<template>
  <svg viewBox="0 0 640 488" role="img" aria-label="Gin Layout 的三个进程：service 提供接口，worker 消费异步任务，cron 负责调度" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <pattern id="mesh" width="88" height="48" patternUnits="userSpaceOnUse">
        <path d="M0 0 88 48M0 48 88 0" fill="none" stroke="currentColor" stroke-width=".8" />
      </pattern>
      <radialGradient id="fade">
        <stop offset=".3" stop-color="white" />
        <stop offset="1" stop-color="white" stop-opacity="0" />
      </radialGradient>
      <mask id="bounds"><rect width="640" height="488" fill="url(#fade)" /></mask>
      <linearGradient id="blue" x1="0" y1="0" x2=".85" y2="1">
        <stop stop-color="#7abaff" /><stop offset=".48" stop-color="#387bff" /><stop offset="1" stop-color="#153bdf" />
      </linearGradient>
      <linearGradient id="edge">
        <stop stop-color="#1b4fe2" /><stop offset=".46" stop-color="#1537aa" /><stop offset=".5" stop-color="#2455dc" />
        <stop offset=".54" stop-color="#1035b6" /><stop offset="1" stop-color="#142f9b" />
      </linearGradient>
      <linearGradient id="glass" x2=".2" y2="1">
        <stop stop-color="#89b1fc" /><stop offset=".64" stop-color="#e1eeff" /><stop offset="1" stop-color="#fafdff" />
      </linearGradient>
      <linearGradient id="rim">
        <stop stop-color="#9bbef9" /><stop offset=".46" stop-color="#d5e8ff" /><stop offset=".5" stop-color="white" />
        <stop offset=".54" stop-color="#a2c3ff" /><stop offset="1" stop-color="#79a7f0" />
      </linearGradient>
      <linearGradient id="navy" x2="0" y2="1">
        <stop stop-color="#122653" /><stop offset="1" stop-color="#3455a2" />
      </linearGradient>
      <filter id="shade" x="-.5" y="-.5" width="2" height="2">
        <feGaussianBlur stdDeviation="13" />
      </filter>
      <path id="plate" d="M-165 -13 -24 -90 Q0 -103 24 -90 L165 -13 Q189 0 165 13 L24 90 Q0 103 -24 90 L-165 13 Q-189 0 -165 -13Z" />
      <path id="side" d="M-177 0v20q0 7 12 13l141 77q24 13 48 0l141-77q12-6 12-13V0Z" />
      <g id="ports" fill="#a5faff" transform="matrix(1 -.545 0 1 100 59)">
        <rect width="7" height="4" rx="2" /><rect x="12" width="7" height="4" rx="2" /><rect x="24" width="7" height="4" rx="2" />
      </g>
      <path id="bolt" d="M-5 0H5 M0 -5V5" stroke="currentColor" stroke-width="1.5" />
    </defs>

    <rect width="640" height="488" fill="url(#mesh)" mask="url(#bounds)" opacity=".35" />
    <g fill="none" stroke="currentColor" stroke-width="1.4">
      <path d="m68 260 118 64m251 18 65-36 76 3M198 166l-66-36-56 19M406 96l74-40 48 -22" />
      <circle cx="68" cy="260" r="4" /><circle cx="76" cy="149" r="4" />
      <circle cx="528" cy="34" r="4" /><circle cx="578" cy="309" r="4" />
      <path stroke-dasharray="4 5" d="M144 134v191m352-191v191M320 49v395" />
    </g>
    <use href="#bolt" x="132" y="84" /><use href="#bolt" x="548" y="262" />
    <use href="#bolt" x="206" y="408" /><use href="#bolt" x="450" y="422" />

    <g transform="translate(320 318)">
      <use href="#plate" y="34" fill="#234eb6" opacity=".28" filter="url(#shade)" />
      <use href="#side" fill="#102350" stroke="#254783" />
      <use href="#plate" fill="url(#navy)" stroke="#789fe9" stroke-width="1.5" />
      <use href="#plate" transform="scale(.91)" stroke="#84adff" fill="none" stroke-dasharray="3 4" />
      <use href="#ports" />
      <path d="m-138 39 42 23" stroke="#698ee9" stroke-width="3" stroke-linecap="round" />
    </g>
    <g transform="translate(320 228)">
      <use href="#plate" transform="translate(0 65) scale(.86)" fill="#081640" opacity=".68" filter="url(#shade)" />
      <use href="#side" fill="url(#rim)" stroke="#729af1" />
      <use href="#plate" fill="url(#glass)" stroke="#fafcff" stroke-width="2" />
      <use href="#plate" transform="scale(.92)" fill="none" stroke="#93baff" stroke-width="1.5" />
      <use href="#ports" />
      <path d="m-138 39 42 23" stroke="#376eee" stroke-width="3" stroke-linecap="round" />
    </g>
    <g transform="translate(320 138)">
      <use href="#plate" transform="translate(0 68) scale(.83)" fill="#295bdb" opacity=".6" filter="url(#shade)" />
      <use href="#side" fill="url(#edge)" />
      <use href="#plate" fill="url(#blue)" stroke="#75baff" stroke-width="1.6" />
      <use href="#plate" transform="scale(.936)" fill="none" stroke="white" stroke-opacity=".32" />
      <use href="#ports" />
      <g transform="matrix(2.62 -1.43 2.62 1.43 -126 0)">
        <path d="M38 9H11v30h27V25H25" fill="none" stroke="white" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />
        <rect x="31" y="32" width="12" height="12" rx="3" fill="#97efff" />
      </g>
    </g>
    <g fill="none" stroke="var(--primary)" stroke-width="1.5" stroke-linejoin="round">
      <path d="m432 117 68-37h86M200 215l-58-32H48m385 135 82 45h78" />
      <g fill="var(--surface)" stroke-width="2">
        <circle cx="432" cy="117" r="5" /><circle cx="200" cy="215" r="5" /><circle cx="433" cy="318" r="5" />
      </g>
    </g>
    <g fill="var(--ink)" font-family="var(--mono)" font-size="17" font-weight="600">
      <text x="504" y="68">service</text><text x="50" y="171">worker</text><text x="532" y="351">cron</text>
    </g>
  </svg>
</template>
