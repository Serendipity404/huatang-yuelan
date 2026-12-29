export function makePanelButton(panel: 'settings' | 'filter') {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = panel === 'settings' ? '脚本设置' : '搜索过滤'
  button.addEventListener('click', () => window.dispatchEvent(new Event(`sht:${panel}`)))
  return button
}

export function makeInfiniteScrollToggle(key: string, defaultEnabled: boolean, setEnabled: (enabled: boolean) => void) {
  const toggle = document.createElement('button')
  toggle.type = 'button'
  toggle.textContent = '无缝翻页'
  const stored = localStorage.getItem(key)
  let enabled = defaultEnabled ? stored !== 'false' : stored === 'true'
  const apply = () => {
    toggle.setAttribute('aria-pressed', String(enabled))
    setEnabled(enabled)
  }
  toggle.addEventListener('click', () => {
    enabled = !enabled
    localStorage.setItem(key, String(enabled))
    apply()
  })
  return { toggle, apply }
}
