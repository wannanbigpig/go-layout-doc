# Gin Layout 使用教程

这组文档面向正在把 Gin Layout 用到真实后台项目里的开发者。它不只列目录和接口，而是解释管理端要怎么配置、配置最终落到哪些表、后端代码如何读取，以及改完后怎样确认权限和运行时状态已经生效。

> 教程随官网文档更新，不维护独立版本。API 页面显示后端接口版本和配套管理后台 Tag；开发候选明确标示“待发布”。部署到共享环境前，仍应结合后端与管理端的 Release Notes、兼容范围和迁移状态确认。

## 推荐阅读路径

| 你的目标 | 建议先读 | 能解决的问题 |
| --- | --- | --- |
| 第一次启动项目 | 本页的“本地启动最短路径” | 启动 API 与管理端，并完成首次保存验收 |
| 给普通管理员授权 | [权限配置与代码接入](./permissions.md) | 接口、菜单、按钮、角色和用户如何串起来 |
| 想把开关或阈值放到后台调整 | [系统参数完整指南](./system-config.md) | 参数怎么建、代码怎么读、缓存怎么刷新 |
| 新增一个受权限保护的业务接口 | [权限配置与代码接入](./permissions.md) | 声明路由、同步 API、绑定菜单和前端按钮 |
| 不确定该用系统参数还是字典 | [系统参数完整指南](./system-config.md) | `sys_config`、`sys_dict`、`config.yaml` 的边界 |
| 接入新的短信供应商 | [短信供应商扩展](./sms-providers.md) | Provider 注册、模板路由、密钥保护和前端表单 |
| 接入 S3、COS、七牛等对象存储 | [存储供应商扩展](./storage-providers.md) | Driver 注册、能力接口、直传契约和历史文件兼容 |
| 看懂任务中心、Worker 和 Cron | [任务、Worker 与 Cron](./task-runtime.md) | 业务任务接入、定时投递、取消、重试和多实例限制 |
| 准备生产部署或版本升级 | [部署、升级与回滚](./deployment-upgrades.md) | 迁移顺序、配置密钥、路由/任务同步和回滚边界 |

## 项目里有哪些能力

Gin Layout 把常见后台基础设施放在一套明确的分层中：

- **认证会话**：JWT Access Token、Refresh Cookie、会话撤销与登录日志。
- **权限体系**：管理员、部门、角色、菜单、按钮、接口权限和数据范围。
- **系统管理**：系统参数、系统字典、文件中心、存储配置、通知与导出记录。
- **任务中心**：Asynq 异步任务、Cron 定时调度、运行记录、重试和取消。
- **审计能力**：请求日志、操作差异、字段脱敏和个人操作记录。
- **工程能力**：声明式路由 Catalog、统一响应、参数校验、i18n、迁移与 CLI。

项目不是把所有逻辑都塞进一个 Gin Handler。普通 JSON 接口遵循以下链路：

```text
Route Catalog
  → Middleware（认证、权限、日志、依赖守卫）
  → Controller（绑定参数）
  → Validator / Form（校验）
  → Service（业务规则、事务、数据范围）
  → Model / GORM（MySQL）
  → Resources（响应字段）
  → Api.Success / Api.Err（统一返回）
```

理解这条链路后，新增功能时就能判断代码应该放在哪一层：controller 不直接查数据库，service 不拼 HTTP 响应，model 不决定页面权限。

## 本地启动最短路径

### 1. 获取代码与依赖

```bash
git clone https://github.com/wannanbigpig/gin-layout.git
cd gin-layout
go mod download
go mod verify
```

当前项目最低要求 Go 1.27.5，以后端 `go.mod` 为准。较低版本可能触发工具链自动下载，需要联网。离线环境请先安装满足要求的 Go 版本。

### 2. 启动开发依赖

```bash
make dev-up
```

该命令会启动本地 MySQL、Redis 与 MinIO。MinIO 控制台使用 `http://127.0.0.1:9002`，HTTP API 服务使用 `9001` 端口。只想手动准备依赖也可以，但要保证 `config.yaml` 指向真实可用的实例。

### 3. 准备配置并执行迁移

```bash
cp config/config.yaml.example ./config.yaml
```

示例默认关闭 MySQL，必须先编辑 `config.yaml`。使用 `make dev-up` 的默认开发数据库时，连接配置为：

```yaml
mysql:
  enable: true
  host: 127.0.0.1
  port: 3306
  database: gin_layout
  username: gin_layout
  password: gin_layout123
```

以上凭据仅对应本地开发依赖；自备数据库请替换为实际连接信息。再检查以下配置：

- `redis.*`：启用 Redis 时设置 `redis.enable: true`，并核对地址与逻辑库。
- `jwt.secret_key`：建议使用 32 字节随机值（Base64 通常约 44 个字符）。
- `security.credential_encryption_key`：短信、对象存储等凭据的独立 32 字节随机主密钥，不能和 JWT 密钥复用。
- `app.app_env`、`queue.namespace`：同一部署的 service、worker、cron 必须一致。

示例配置已引用环境变量。分别生成两把密钥，保存到本地受保护的环境配置，并在启动各进程的终端中加载同一组值：

```bash
export JWT_SECRET_KEY="$(openssl rand -base64 32)"
export CREDENTIAL_ENCRYPTION_KEY="$(openssl rand -base64 32)"
```

不要在每个终端或每次重启时重新生成密钥。配置完成后执行：

```bash
go run main.go -c ./config.yaml command migrate check
go run main.go -c ./config.yaml command migrate up
go run main.go -c ./config.yaml command api-route -y
```

首次安装也必须执行 `api-route`：迁移创建表和默认基础数据，该命令补齐 API 目录、默认菜单/API 绑定并同步权限。否则超级管理员可能可以登录，普通角色仍无法完成授权。

### 4. 启动进程

```bash
GO_ENV=development go run main.go -c ./config.yaml service
```

如果启用了队列和定时任务，再分别启动：

```bash
GO_ENV=development go run main.go -c ./config.yaml worker
GO_ENV=development go run main.go -c ./config.yaml cron
```

三类进程职责不同：`service` 提供 HTTP API，`worker` 消费 Asynq，`cron` 负责定时调度。它们不是三个 API 副本。

### 5. 检查运行状态

```bash
curl http://127.0.0.1:9001/ping
curl http://127.0.0.1:9001/health/readiness
```

- `/ping` 用于确认 HTTP 进程存活。
- `/health/readiness` 必须返回 HTTP `200`、顶层 `ready: true`，且 `dependencies.mysql.ready: true`；已启用的 Redis、队列也必须就绪。若提示 `mysql is disabled`，检查 `mysql.enable`。仅 `/ping` 成功不能说明登录和业务接口可用。

## 启动管理端与首次验收

### 6. 启动配套管理端

保持后端 `service` 运行。在新终端准备 Node.js（`^22.22.2`、`^24.15.0` 或 `>=26.0.0`），从后端仓库的同级目录获取前端：

```bash
git clone https://github.com/wannanbigpig/go-admin-ui.git
cd go-admin-ui
# Node.js 25 起不附带 Corepack，首次使用时安装
command -v corepack >/dev/null || npm install -g corepack
corepack pnpm install --frozen-lockfile
corepack pnpm run dev
```

前端 `packageManager` 固定为 pnpm 12.10.0。打开 `http://127.0.0.1:3000`；默认 `.env.development` 通过同源代理连接 `http://127.0.0.1:9001`，`VITE_ENABLE_MOCK=false`。后端地址不同请修改 `VITE_PROXY_TARGET`，不要用 Mock 成功替代真实联调。

### 7. 登录并完成首次业务验收

初始化环境默认提供超级管理员：

```text
账号：super_admin
密码：123456
```

它只适合本地初始化。第一次登录后应立即修改密码，生产环境不得继续使用默认凭证。

进入头像菜单的“个人中心”，在个人资料页编辑昵称并提交，然后刷新页面。昵称仍为保存值、对应业务请求返回 `code=0`，才说明前端、登录态与后端业务读写已连通。

| 现象 | 排查路径 |
| --- | --- |
| 验证码不显示、代理连接失败 | 确认 `service` 运行、9001 端口可达，核对 `VITE_PROXY_TARGET`。 |
| 登录或业务请求返回 500/503 | 检查 `/health/readiness`、MySQL 及已启用的 Redis/队列依赖。 |
| 登录后请求返回 401 | 查看具体 `code/msg`，核对会话、Cookie 与各进程 JWT 密钥。登录日志中 `revoked_code=6` 表示本人变更登录凭据，例如修改密码或换绑手机号。 |
| 普通用户菜单缺失或业务请求返回 403 | 确认 `api-route` 已同步，再核对菜单/API 绑定及角色授权；不要关闭鉴权来绕过。 |

### 使用仪表盘

登录后，在「今日工作台」使用快捷入口，在「我的工作」处理待办、查看最近操作。快捷入口按账号权限显示，窄屏可点「展开全部」。表格行内的编辑、详情等操作可能收进「更多」菜单。

| 区域 | 所需权限 | 数据口径 |
| --- | --- | --- |
| 今日概览 | `dashboard:overview` | 活跃用户按今日成功登录账号去重。请求总量和失败请求统计今天，任务完成率为成功次数除以总次数。 |
| 访问趋势与请求诊断 | `dashboard:statistics` | 按所选日期展示请求量、错误数和成功登录次数。单日直接显示数值，多日可单看一项或对比三项。 |
| 当前存储占用 | `dashboard:statistics` | 统计当前未删除的文件记录及总字节数，按类型展示字节占比。 |
| 服务器监控 | `dashboard:monitor` | 页面可见时每 15 秒刷新，也可手动刷新。 |

**日期只影响趋势和请求诊断。** 默认显示近 7 天，可切换到 30 天或自定义起止日期。自定义最多 90 个自然日，含首尾两天。服务端按统计时区解释日期，图表标注实际返回区间。切回已有的有效自定义区间会重新查询。

请求耗时图以各耗时分组的总次数为分母，计算低于 100 毫秒的请求占比。HTTP 错误按次数列出前 10 项，点击状态码可调整参与占比计算的项目。所选区间没有 HTTP 错误时保留空态。「区间失败请求」统计业务码非零或 HTTP 状态码大于等于 400 的请求，同一次请求只计一次，因此可能高于图中合计。

## 登录与公共调用约定

普通登录态和权限接口通过请求头携带 Access Token：

```http
Authorization: Bearer <access_token>
```

普通 JSON 接口统一返回：

```json
{
  "code": 0,
  "msg": "OK",
  "data": {},
  "cost": "2.31ms",
  "request_id": "7d9d6d0e-51a3-4b80-a3b2-6ec759f5cd30"
}
```

`code=0` 表示业务成功，同时 HTTP 状态为 `200`。失败时不要只判断 HTTP 状态，也要读取 `code` 和 `msg`；`request_id` 用于服务端日志追踪。

## 管理端配置的基本顺序

很多“为什么菜单有了但接口还是 403”的问题，都来自配置顺序不完整。建议按以下顺序操作：

1. **路由进入 Catalog**：后端代码声明接口路径与安全策略。
2. **同步接口元数据**：首次安装或路由变化后执行 `command api-route -y`。
3. **菜单绑定接口**：菜单或按钮节点的 `api_list` 关联 API。
4. **角色选择菜单**：角色的 `menu_list` 选择真实授权节点并设置数据范围。
5. **用户或部门绑定角色**：最终权限会同步到 Casbin。
6. **前端按按钮 Code 控制显示**：服务端 API 权限仍是最终安全边界。

完整操作与代码示例见 [权限配置与代码接入](./permissions.md)。

## 配置应该放在哪里

| 内容 | 应放位置 | 例子 |
| --- | --- | --- |
| 数据库、Redis、JWT、进程级开关 | `config.yaml` | `mysql.*`、`redis.*`、`jwt.secret_key` |
| 允许后台调整的运行时策略 | `sys_config` | 登录锁定次数、待办提醒开关 |
| 页面展示选项、标签和颜色 | `sys_dict` | 通用状态、菜单类型、HTTP 方法 |
| 定时任务启停与 Cron 表达式 | `task_definitions` | 任务状态、`cron_spec` |
| 权限规则、状态机、字段语义 | 代码与 migration | `SecurityPolicy`、validator 枚举 |

不要为了“可配置”把安全边界、路由或状态机放进系统参数。运行时参数也必须由代码提供类型约束、默认值和降级行为。详细接入方式见 [系统参数完整指南](./system-config.md)。

## 修改后的验证建议

不同变更对应不同验证，不需要每次都重建数据库：

```bash
# Go 代码与共享行为
go test ./...
go vet ./...

# 依赖完整性
go mod verify

# migration 变更
go run main.go -c ./config.yaml command migrate check

# 路由、方法或安全策略变化后，在已授权的目标环境同步
go run main.go -c ./config.yaml command api-route -y
```

`init-system` 会清空目标数据库对象，不是常规验证命令。普通功能开发只运行迁移和相关测试，不要为了“重新初始化一下”误删环境数据。

## 下一步

- [配置一套可用的角色、菜单与接口权限](./permissions.md)
- [新增一个后台可调整的业务参数，并在 Go 代码中读取](./system-config.md)
- [新增短信供应商并接入登录验证码或待办提醒](./sms-providers.md)
- [新增对象存储驱动并声明它支持的上传能力](./storage-providers.md)
- [部署 worker/cron 并理解当前多实例边界](./task-runtime.md)
- [按可回滚顺序完成一次版本升级](./deployment-upgrades.md)
