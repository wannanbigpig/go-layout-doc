<template>
  <section class="api-version-info" aria-label="API 版本与管理后台对应关系">
    <div class="api-version-line">
      <div class="api-version-controls">
        <label>后端版本
          <select :value="selected" aria-label="后端 API 版本" @change="$emit('change', $event.target.value)">
            <option value="current">内置 {{ currentTag }}{{ currentState === 'tagged' ? '' : '（开发候选）' }}</option>
            <option v-for="entry in versions" :key="entry.tag" :value="entry.tag">{{ entry.tag }}</option>
            <option v-if="selected !== 'current' && !versions.some((entry) => entry.tag === selected)" :value="selected">{{ selected }}（待核对）</option>
          </select>
        </label>
        <button type="button" :disabled="loading" aria-label="检查新版本" title="检查新版本" @click="$emit('refresh')">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 11a9 9 0 1 0-2.5 7M21 5v6h-6"/>
          </svg>
          <span>检查新版本</span>
        </button>
      </div>
      <div v-if="source" class="api-version-pair">
        <div>
          <span>后端</span>
          <b>{{ source.tag }}</b>
          <small v-if="source.state !== 'tagged'">待发布</small>
        </div>
        <div>
          <span>配套管理后台</span>
          <a v-if="source.frontend?.state === 'tagged'" :href="`${source.frontend.repository}/tree/${source.frontend.tag}`" target="_blank" rel="noreferrer">{{ source.frontend.tag }}</a>
          <b v-else>{{ source.frontend?.tag || frontendStatus || '尚无兼容的正式 Tag' }}</b>
          <small v-if="source.frontend && source.frontend.state !== 'tagged'">待发布</small>
          <small v-else-if="source.state === 'tagged' && source.frontend">兼容范围已核对</small>
        </div>
      </div>
      <nav v-if="source" class="api-contract-links" aria-label="版本资料">
        <a :href="href('openapi')" @click="openReference($event, 'openapi')">OpenAPI</a>
        <a :href="href('errors')" @click="openReference($event, 'errors')">错误码</a>
        <a :href="href('upgrade')" @click="openReference($event, 'upgrade')">后端升级说明</a>
        <a :href="href('versions')" @click="openReference($event, 'versions')">版本对应信息</a>
      </nav>
    </div>
    <p v-if="loading" role="status">正在读取版本资料…</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <button v-if="missingSnapshot" type="button" @click="$emit('change', 'current')">打开当前内置版本</button>
    <p v-if="discoveryError" role="status">暂时无法检查新版本：{{ discoveryError }}。<template v-if="source">正在显示 {{ source.tag }} 的已读取资料。</template></p>
    <p v-if="source?.frontend && frontendStatus" role="status">{{ frontendStatus }}</p>
  </section>
</template>

<script setup>
defineProps({ source: Object, selected: String, versions: Array, loading: Boolean, error: String, discoveryError: String, missingSnapshot: Boolean, frontendStatus: String, currentTag: String, currentState: String, href: Function })
const emit = defineEmits(['change', 'refresh', 'reference'])
function openReference(event, name) {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  emit('reference', name)
}
</script>

<style scoped>
.api-version-info {
  margin-bottom: 18px;
  font-size: 14px;
  color: var(--text);
  overflow-wrap: anywhere;
}
.api-version-line, .api-version-controls, label, .api-version-pair, .api-version-pair div, .api-contract-links {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.api-version-line { flex-wrap: wrap; gap: 8px 24px; }
.api-version-controls { gap: 12px; }
label, .api-version-pair span, p { color: var(--muted); }
label { white-space: nowrap; }
select {
  min-width: 0;
  height: 34px;
  padding: 0 8px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--card-bg);
  color: var(--ink);
  font-weight: 500;
}
button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
  min-height: 34px;
  color: var(--primary);
}
button:disabled { opacity: .65; cursor: wait; }
.api-version-pair { flex-wrap: wrap; gap: 4px 16px; }
.api-version-pair div { flex-wrap: wrap; gap: 4px 6px; }
.api-version-pair b, .api-version-pair a { font-family: var(--mono); }
small { color: var(--muted); font-size: 12px; }
.api-contract-links { flex-wrap: wrap; gap: 4px 20px; margin-left: auto; }
a { color: var(--primary); line-height: 2.2; }
a:hover, button:hover { text-decoration: underline; text-underline-offset: 4px; }
p { margin: 8px 0 0; }
p[role="alert"] { color: var(--api-red); }
@media (max-width: 1100px) {
  .api-contract-links { flex-basis: 100%; }
}
@media (max-width: 640px) {
  .api-version-info { font-size: 13px; margin-bottom: 12px; }
  .api-version-line { gap: 6px; }
  .api-version-controls, label { flex: 1; }
  .api-version-controls { flex-basis: 100%; gap: 8px; }
  select { flex: 1; padding: 0 4px; }
  .api-version-pair { gap: 4px 10px; }
  .api-contract-links { justify-content: space-between; gap: 2px 8px; }
}
@media (max-width: 370px) {
  .api-version-controls button { width: 32px; justify-content: center; }
  .api-version-controls button span { display: none; }
}
</style>
