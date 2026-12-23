# 任务、Worker 与 Cron

Gin Layout 有三种进程角色：

| 进程 | 职责 | 能否多实例 |
| --- | --- | --- |
| `service` | HTTP API、登录、权限、WebSocket | 可以横向扩容 |
| `worker` | 消费 Asynq 异步任务 | 可以多实例竞争消费 |
| `cron` | 按 Cron 表达式触发周期任务，启用队列时补投已登记的任务和取消结果通知 | 当前只能运行一个实例 |

它们应使用相同 MySQL、Redis 逻辑库、`app.app_env`、`queue.namespace`、JWT 密钥和凭据加密主密钥。

## Worker 适合什么任务

Worker 适合耗时、可重试、无需阻塞 HTTP 响应的工作，例如请求日志落库和导出。启动命令：

```bash
GO_ENV=development go run main.go -c ./config.yaml worker
```

`queue.queues` 必须包含任务使用的队列，并配置正权重。`Submit` 在登记前检查该配置，直接向未配置的队列发消息则可能无人消费。多个 Worker 竞争消费时，Asynq 仍可能重复投递，Handler 要能幂等处理或先领取执行权。

不要同时运行 `make dev-worker` 和手动启动另一个开发 Worker，否则会产生多消费者和重复重试现象。

## Cron 适合什么任务

启动定时调度进程：

```bash
GO_ENV=development go run main.go -c ./config.yaml cron
```

内置任务声明位于 `internal/cron/`，运行配置保存于 `task_definitions`。代码定义和运营配置的边界是：

- 代码决定任务 Code、Handler、默认表达式与安全属性。
- 数据库决定当前 `status`、`cron_spec`、是否允许手动触发、重试与记录策略。
- Cron 进程会周期读取变化并更新本机调度。

新增或修改任务定义后执行：

```bash
go run main.go -c ./config.yaml command task sync-definitions
go run main.go -c ./config.yaml command task scan-async
go run main.go -c ./config.yaml command task scan-cron
```

新增任务只需同步定义。整库重建仅通过带备份与目标库确认的运维 CLI `init-system` 执行，任务中心不提供该操作。

### 直接执行还是提交给 Worker

演示、文件访问记录回写、过期文件清理、审计日志清理、待办提醒这五个内置任务由 Cron 直接执行。新增同类处理器沿用 `internal/cron/` 的 `RegisterHandler`，队列关闭时仍可按计划运行。

如果每轮要为多份预约生成报表，可以让 Cron 扫描到期预约，为每份报表提交一个异步任务。设置 `queue.enable=true`，部署相同任务声明和队列配置的三个进程。API 手动提交和 Cron 定时提交各自使用本进程的发布器，Worker 消费报表任务。`queue.consume_cron_fallback` 仅用于兼容旧的定时任务消息，新的投递型 Cron 不走这条消费路径。

### 接入一项业务任务

以下片段以预约报表为例，`reports` 代表应用自己的业务模块，框架默认不启用该示例。将声明放在 `cmd/bootstrapx/app_tasks.go` 的 `registerApplicationTasks`，或从该函数调用业务模块的注册函数。

```go
// registerApplicationTasks 为 API、Worker、Cron 和任务定义命令注册同一份声明。
func registerApplicationTasks() error {
    if err := taskkit.RegisterAsync(taskkit.AsyncSpec{
        Definition: model.TaskDefinition{
            Code: "report:generate", Name: "生成预约报表",
            Queue: "default", Status: model.TaskStatusEnabled,
        },
        Handle: reports.Generate,
        BindTx: reports.BindRun,
        Cancel: taskkit.CancelPolicy{
            Mode:        taskkit.RevokeOnAccept,
            OnRequestTx: reports.RevokeRun,
            OnResolved:  taskkit.OnCanceled(reports.NotifyCanceled),
        },
    }); err != nil {
        return err
    }
    return taskkit.RegisterDispatchCron(taskkit.CronSpec{
        Definition: model.TaskDefinition{
            Code: "cron:report-scan", Name: "扫描到期报表",
            CronSpec: "0 * * * * *", Handler: "report.scan",
            Status: model.TaskStatusEnabled, AllowManual: model.TaskManualAllowed,
        },
        Handle: reports.ScanDue,
    })
}
```

同步任务定义后，扫描处理器 `ScanDue(ctx context.Context, params map[string]any, submitter taskkit.Submitter) error` 逐条提交到期预约。业务 API 通过鉴权后可使用 `taskcenter.NewTaskCenterService()` 作为同一个 `Submitter`。通过 `RegisterAsync` 注册的异步任务统一由业务 `Submit` 入口提交。

任务定义列表 `GET /admin/v1/task/list` 对注册型异步任务返回 `business_submit_only=true`。管理端据此禁用「立即触发」和运营配置中的手动触发开关。即使历史配置允许手动触发，保存时也应传 `allow_manual=0`，不回传只读标记。

示例允许管理员凭 `task:trigger` 权限在任务定义中立即触发 `cron:report-scan`，调用 `POST /admin/v1/task/trigger`。手动 Cron 的 `task_id` 用于追踪来源，省略时自动生成。**上次执行结束后，即使传入相同的 `task_id`，也可以新建运行并再次扫描。** 请求超时时先按任务编码和来源 ID 查看执行记录，避免重复触发。

需要避免同一预约重复生成报表时，在子任务的 `Submit` 调用中指定业务键和版本。框架负责生成 `managed:` 消息 ID。

```go
// submitReport 示例中提交租户 1 的报表 7，同一预约重复提交时沿用 v1。
func submitReport(ctx context.Context, submitter taskkit.Submitter) (taskkit.Receipt, error) {
    return submitter.Submit(ctx, taskkit.SubmitRequest{
        TaskCode:    "report:generate",
        BusinessKey: "tenant1/report7",
        Generation:  "v1",
        Payload:     map[string]any{"report_id": 7},
    })
}
```

- **登记与复用**。使用非事务连接调用 `Submit`。`Payload` 必须编码为 JSON 对象。框架在同一事务写入运行、入队事件和 `task_outbox` 记录，并调用 `BindTx` 校验预约版本、绑定运行 ID。相同任务编码、业务键和版本重复提交会返回已有的 `receipt.RunID`，`receipt.Reused` 为真。已取消的预约再次被扫描也不会重新创建任务。重新预约时更新版本。
- **投递与执行**。事务提交后尝试入队。查看 `receipt.DispatchStatus` 判断是否已收到队列确认。Worker 的 `Handle(ctx context.Context, payload []byte) error` 可通过 `taskkit.RunID(ctx)` 获取执行身份，最终写入时仍应核对运行 ID、版本和业务状态。
- **预约版本复核**。预约在等待期间可能变化时，可实现 `CanPublish(ctx context.Context, db *gorm.DB, b taskkit.Binding) (bool, error)`。首次投递、补投和 Worker 进入处理器前都会复核版本。投递前返回 `false` 时停止投递，锁定并重新核对运行状态。只有仍待执行的失效预约才记为 4=失败，保留已领取、已取消或已提交的结果。Worker 复核未通过时跳过业务处理器，版本失效的消息不再自动重试。
- **扫描和子任务**。父任务结束事件的 `meta.dispatch` 分别统计扫描提交次数 `scanned`、新登记 `registered`、已复用 `reused`、已入队 `sent`、待补投 `pending` 和失败 `failed`。子任务的入队事件用 `meta.parent_run_id` 关联首次登记它的扫描。扫描已完成时，部分报表仍可能等待执行。

## 为什么当前只允许一个 Cron 实例

普通任务只有进程内 `SkipIfStillRunning` 保护。启动多个 Cron 实例后，每个实例都有自己的调度器，同一周期可能重复触发。

高风险任务虽有 Redis 执行锁，但当前锁：

- 只覆盖明确标记为高风险的任务；
- 只保证执行期间互斥，不保证每个调度周期只有一次触发；
- 固定 30 分钟 TTL，没有自动续期；
- 长任务超过 TTL 后仍可能再次并发。

因此当前生产约束是：只运行一个 Cron 实例。若将来需要高可用 Cron，需要按“任务 Code + 调度周期”做唯一触发记录、锁续期和故障接管，不能只多启动一个副本。

## 任务中心怎么理解

任务中心主要展示三类信息：

- **任务定义**：系统有哪些任务、是否启用、能否手动执行或重试。
- **运行明细**：一次具体执行的状态、耗时、错误和重试关系。
- **统计趋势**：在筛选时间段内成功、失败、超时、取消和中断的聚合。

### 从统计定位执行记录

`GET /admin/v1/task/run/stats/trend` 的每个趋势点以 `window_start` 标记起点。查询跨度不超过 24 小时时按小时展示（`window_size=1`），超过 24 小时按自然日汇总（`window_size=2`）。读取 `total_count`、`success_count`、`failed_count` 等计数。成功记录可能采样保留，`sampled_success_count` 表示实际留有明细的成功次数。

从失败、超时、中断或已取消统计打开明细时，按 `GET /admin/v1/task/run/stats` 的返回值构造 `GET /admin/v1/task/run/list` 请求。

1. 保留已选的 `task_code`、`kind`、`source`，传入对应的 `status`（4=失败，7=超时，8=中断，5=已取消）。
2. 将 `detail_time_basis` 传给 `time_basis`。当前为 2=执行结束时间，省略时按创建时间筛选，会漏掉区间前创建、区间内结束的任务。
3. 将带时区的 `detail_start_at`、`detail_end_at` 原样传给 `start_time`、`end_time`。旧版缺少这对字段时，使用成对的 `detail_start_time`、`detail_end_time`，按服务端时区解释。

统计按落在查询区间内的整点选取完整小时窗口。例如查询 09:20 到 10:15，只选中 10:00 开始的窗口，对应明细为 10:00:00 到 10:59:59。若查询 09:20 到 09:40，没有整点，四个明细时间字段均为 `null`，管理端禁用下钻。自行接入时也应停止查询，避免误查全部明细。

### 重试与耗时

- 队列自动重试沿用同一条运行，`attempt` 区分尝试。新一轮已领取但还没登记启动就超时或失败时，`started_at` 为空，`duration_ms` 为 0，上一轮执行和退避等待均不计入。等待重试期间直接取消则保留上一次尝试的实际耗时。
- 手动重试创建新的 `run_id`。只有失败、超时或中断的运行才可能重试，还需满足任务定义和重试链限制。具备 `task:retry` 权限时，按 `can_retry` 判断能否操作，受限原因见 `retry_block_reason`。
- 导出重试后，原导出编号会改绑到新运行。失去关联的历史运行即使显示失败也不能再重试。查看详情中的 `latest_retry_run_id`，通过管理端路由 `/task/center?tab=run&run_id=43` 打开最近一次重试（将 43 换成实际值），再核实当前关联和重试资格。普通任务不检查导出关联。

### 取消与重发信号

只有异步任务支持取消。执行记录列表和详情通过 `can_cancel` 标记是否允许从任务中心操作，受限原因见 `cancel_block_reason`。申请和重发都要求 `task:cancel` 权限。设置 `BusinessOnly: true` 时由业务页面处理，后端先校验权限、数据范围和运行归属，再用非事务连接调用 `CancelBusinessTask(ctx, runID, triggerUserID, triggerAccount, cancelReason)`。

向 `POST /admin/v1/task/run/cancel` 提交 `run_id` 和可选的 `reason` 后，按运行状态处理。

| 场景 | 结果 |
| --- | --- |
| 经 `Submit` 登记，正在等待执行或等待自动重试 | 若取消先取得执行记录并提交，直接进入 5=已取消，同时停止未确认的投递。旧消息即使迟到也不能再执行该运行。历史队列任务沿用原取消逻辑。 |
| 普通队列任务手动重试后，Worker 已领取但尚未登记启动 | 待执行的新记录和首次领取均为 `attempt=1` 时仍可取消。自动重试需要确认领取的是更新一轮，防止上一轮消息误取消后续尝试。 |
| 正在执行 | 首次受理后进入 9=取消中，再向 Worker 发停止信号。若信号发送失败，先刷新记录。仍为 9 且允许重发时可再次提交同一 `run_id`，沿用首次申请人和原因。 |
| 已有终态 | 以执行记录为准。协作取消期间，任务可能先成功、失败或超时。确认取消后显示 5=已取消。 |

默认采用协作取消。示例中的 `RevokeOnAccept` 要求同时声明 `OnRequestTx`，在首次受理的事务中撤销结果写入资格。钩子拒绝或报错会回滚本次申请。通过运行 ID 或执行令牌约束最终写入，防止迟到的成功结果重新发布报表。

`OnResolved` 在终态提交后收到实际结果。只处理已取消结果时可用 `taskkit.OnCanceled(fn)`。需要多个接收方时用 `Subscribers` 配置其他具名回调。每个接收方独立重试，按 `CancelResult.EventID` 幂等处理。`OnRequestTx` 负责必须立即生效的本库变更，外部通知放到结果回调。

### 区分执行、入队和通知

| 列表和详情字段 | 如何判断 |
| --- | --- |
| `status` | 本次运行的执行状态。已入队的任务仍可能等待 Worker。 |
| `dispatch_status` | pending=待投递，sent=已入队，failed=投递失败，stopped=已停止投递。 |
| `cancel_sync_status` | pending=通知待同步，sent=通知已同步，failed=通知同步失败。多个订阅者中优先展示失败，其次是待同步。 |

没有对应投递记录时省略相关字段。执行终态和通知进度独立更新。例如报表已取消但通知待同步时，不需要再次取消或重跑报表。

管理端打开执行详情后，运行未结束、待投递或通知待同步时，每 5 秒刷新详情和事件。首次读取详情成功后，即使事件请求失败也会继续刷新。关闭详情或切换面板会停止本次详情轮询。

### 补投与排查

完成初始化迁移并确认 `task_outbox` 表已创建后，以 `queue.enable=true` 启动 Cron。已启动的 Cron 每 5 秒检查到期的任务入队记录（`publish`）和取消结果通知（`resolved`）。获取数据库连接或读取表元数据暂时失败时，下轮重查。确认缺少 `task_outbox` 时，Cron 告警并移除补投调度，完成迁移后需重启 Cron。

进程中断后，已认领记录可在 1 分钟认领期限到期后重新领取。每条记录首次投递和后续重试累计最多 5 次。补投沿用原消息 ID，通知重试只调用对应订阅者。

启用补投后，Cron 每五分钟分别检查 1=等待执行和 9=取消中的异步任务。排队时长从 `created_at` 算起，等待取消确认的时长从 `cancel_requested_at` 算起。每类等待满五分钟时，只对最早的一条记录写入日志，附带 `run_id`、`task_code` 和 `status`。该检查只告警，不会将等待中的任务改成失败、超时或已取消。

### 「我的导出」显示投递未确认怎么办

个人导出列表和详情仅在导出仍为 `status=1`（待执行）且入队投递耗尽时返回 `dispatch_status=failed`。发送超时后消息仍可能已入队。**暂勿重复提交**，将详情里的完整导出编号 `public_id` 提供给管理员。相同筛选条件再次导出会创建独立任务。

页面可见时，活动导出或已打开的活动详情每 15 秒刷新一次。「投递未确认」仍会刷新。同一筛选和分页刷新失败时保留上次的活动列表，连续失败 3 次后暂停自动刷新，可手动查询恢复。已取消且没有文件时显示「已取消」。

管理员可在获授权的环境中按以下步骤核对。

1. 用只读连接查询当前关联，替换示例中的完整导出编号。只看 `kind='publish'` 的投递，避免混入结果通知。

   ```sql
   SELECT e.public_id, e.status AS export_status, e.task_run_id,
          r.task_code, r.status AS run_status, r.queue, r.source_id,
          r.attempt, r.started_at, r.finished_at,
          o.status AS dispatch_status, o.attempts, o.lease_until,
          o.next_attempt_at, o.last_error
   FROM sys_export_records AS e
   LEFT JOIN task_runs AS r ON r.id = e.task_run_id
   LEFT JOIN task_outbox AS o ON o.run_id = r.id AND o.kind = 'publish'
   WHERE e.public_id = 'cf70a3fa-d3f6-4a76-ac5c-f9ae04272003';
   ```

2. 按 `task_run_id` 查任务中心执行事件，结合 `source_id` 核对队列、发布器和 Worker 日志。`attempts` 统计投递认领次数，`attempt` 记录执行尝试。检查命名空间和目标队列是否一致、Worker 是否正常消费。已开始或完成时跟踪原任务。未查到投递记录也不能据此断定消息未送达。
3. 只有确认原任务未执行且仍待执行时，才由有权限的管理员从任务中心取消该运行。确认原任务和导出均为 5=已取消后，再按需从原导出入口重新创建。若状态不明或取消时已完成，先复查原结果。不要直接改库或手动重投消息。

## 幂等、重试和通知

- 请求审计使用稳定 `request_id` 避免重复落库。
- 导出任务使用数据库条件更新和稳定 Task ID 领取执行权。
- 待办提醒使用包含待办 ID、截止时间和提醒类型的幂等键。
- WebSocket 只负责实时体验，最终状态以数据库消息、任务记录或导出记录为准。

供应商“已接受”不等于短信已送达。结果未知时默认不自动重试，避免重复通知和重复计费。

## 上线检查

后端仓库的 `internal/service/taskcenter/dispatch_test.go` 提供预约报表示例，覆盖重复扫描、取消、迟到消息和新版本预约。可在后端仓库运行该用例。

```bash
go test ./internal/service/taskcenter -run TestScheduledReport -count=1
```

1. 执行 migration。
2. 同步任务定义。
3. 检查 `queue.queues`。
4. 启动一个 Cron 和按容量需要启动的 Worker。
5. 在任务中心确认定义与运行状态。
6. 手动触发一个允许执行的低风险任务。
7. 验证失败明细、重试关系和通知，不只看统计数字。
