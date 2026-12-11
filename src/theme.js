import { onMounted, onUnmounted, ref } from 'vue'

const THEME_KEY = 'gin_layout_theme'

export function useSiteTheme() {
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')
  let savedTheme
  try {
    savedTheme = window.localStorage.getItem(THEME_KEY)
  } catch {
    // 浏览器禁用本地存储时，初始主题跟随系统。
  }
  // 首屏使用预渲染的主题，接管后应用系统或用户偏好。
  const theme = ref('light')

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', theme.value)
    document.documentElement.style.colorScheme = theme.value
  }

  function handleSystemThemeChange(event) {
    if (savedTheme === 'dark' || savedTheme === 'light') return
    theme.value = event.matches ? 'dark' : 'light'
    applyTheme()
  }

  function handleThemeToggle() {
    savedTheme = theme.value === 'dark' ? 'light' : 'dark'
    theme.value = savedTheme
    applyTheme()
    try {
      window.localStorage.setItem(THEME_KEY, savedTheme)
    } catch {
      // 无法持久化时，本页仍保留手动选择。
    }
  }

  onMounted(() => {
    theme.value = savedTheme === 'light' || savedTheme === 'dark'
      ? savedTheme
      : systemTheme.matches ? 'dark' : 'light'
    applyTheme()
    systemTheme.addEventListener('change', handleSystemThemeChange)
  })
  onUnmounted(() => systemTheme.removeEventListener('change', handleSystemThemeChange))

  return { theme, handleThemeToggle }
}
