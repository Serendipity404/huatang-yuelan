import { isMobile, pageUrl, readPage } from './layout.ts'
import { keys } from '../services/config.ts'

let page = 1
export function setCurrentPage(value: number) {
  if (Number.isFinite(value) && value >= 1) page = value
  updatePageNumber()
  savePageState()
}
export function currentPage() { return page }

function savePageState() {
  if (location.pathname.endsWith('search.php')) {
    const params = new URLSearchParams(location.search)
    const keyword = document.querySelector('.sttl .emfont')?.textContent || params.get('kw') || document.querySelector<HTMLInputElement>('#scform_srchtxt')?.value || ''
    params.delete('page')
    const query = params.toString()
    const baseUrl = location.pathname + (query ? `?${query}` : '')
    localStorage.setItem('lastSearchState', JSON.stringify({ keyword, page: String(page), baseUrl }))
    return
  }
  const sectionName = document.querySelector('#pt .z a:last-of-type, .n5_tbys .dqym')?.textContent
  if (!sectionName) return
  const pageLink = document.querySelector<HTMLAnchorElement>('.pg a[href*="page="], .pg a[href*="-"], .page a[href*="page="]')
  const urlTemplate = pageLink?.href.replace(/([?&]page=)\d+/, '$1__PAGE__').replace(/-\d+\.html/, '-__PAGE__.html') || null
  localStorage.setItem('lastForumState', JSON.stringify({ sectionName, page: String(page), urlTemplate }))
}

interface DesktopPageControls {
  display: HTMLDivElement
  button: HTMLButtonElement
  input: HTMLInputElement
  editor: HTMLSpanElement
  value: HTMLSpanElement
  measure: HTMLSpanElement
}
let desktopPage: DesktopPageControls | undefined
let mobileUpdate: (() => void) | undefined
const desktopPageInputTitle = '输入页码，Enter 跳转，Esc 取消'

function makePageDisplay() {
  const display = document.createElement('div')
  display.id = 'page-number-display'
  return display
}

function makePageInput() {
  const input = document.createElement('input')
  input.type = 'text'
  input.inputMode = 'numeric'
  input.setAttribute('aria-label', '目标页码')
  return input
}

function pageInputTarget(input: HTMLInputElement) {
  const value = input.value.trim()
  const target = Number(value)
  return /^\d+$/.test(value) && Number.isSafeInteger(target) && target >= 1 ? target : null
}

function editPage({ button, input, editor }: DesktopPageControls) {
  button.hidden = true
  input.hidden = false
  editor.hidden = false
  input.value = String(page)
  input.focus()
  input.select()
  updatePageNumber()
}

function finishEditing({ button, input, editor }: DesktopPageControls) {
  input.hidden = true
  editor.hidden = true
  input.removeAttribute('aria-invalid')
  input.title = desktopPageInputTitle
  button.hidden = false
  updatePageNumber()
}

function jumpToPage(input: HTMLInputElement) {
  const target = pageInputTarget(input)
  if (target === null) {
    input.setAttribute('aria-invalid', 'true')
    input.title = '请输入大于 0 的整数页码'
    input.select()
    return
  }
  location.assign(pageUrl(target))
}

function isScrollTopVisible(top: HTMLElement) {
  return getComputedStyle(top).visibility !== 'hidden' && top.offsetHeight !== 0
}

function positionPageToolbar(top: HTMLElement, numberWidth: number) {
  const toolbarWidth = Math.max(72, 34 + numberWidth)
  const content = document.querySelector<HTMLElement>('#wp') || document.querySelector<HTMLElement>('#ct')
  const contentRight = content?.getBoundingClientRect().right || parseFloat(top.style.left) || top.getBoundingClientRect().left
  const left = Math.max(8, Math.min(contentRight + 8, window.innerWidth - toolbarWidth - 8))
  top.style.setProperty('--sht-toolbar-width', `${toolbarWidth}px`)
  top.style.setProperty('--sht-toolbar-left', `${left}px`)
}

function updateDesktopPage({ display, input, value, measure }: DesktopPageControls) {
  const pageText = String(page)
  value.textContent = pageText
  const top = document.querySelector<HTMLElement>('#scrolltop')
  if (!top || !isScrollTopVisible(top)) {
    display.hidden = true
    return
  }
  display.hidden = false
  measure.textContent = pageText
  const currentWidth = measure.getBoundingClientRect().width
  measure.textContent = input.hidden ? pageText : input.value || '0'
  const numberWidth = Math.ceil(Math.max(currentWidth, measure.getBoundingClientRect().width)) + 6
  input.style.width = `${numberWidth}px`
  value.style.width = `${numberWidth}px`
  positionPageToolbar(top, numberWidth)
}

export function updatePageNumber() {
  if (isMobile()) mobileUpdate?.()
  else if (desktopPage) updateDesktopPage(desktopPage)
}

function appendPageLabel(container: HTMLElement, value: HTMLElement) {
  const prefix = document.createElement('span')
  const suffix = document.createElement('span')
  prefix.textContent = '第'
  suffix.textContent = '页'
  container.append(prefix, value, suffix)
}

function makeDesktopPageControls(): DesktopPageControls {
  const display = makePageDisplay()
  display.hidden = true
  const button = document.createElement('button')
  button.type = 'button'
  button.title = '点击输入页码'
  button.setAttribute('aria-label', '跳转到指定页')
  const value = document.createElement('span')
  value.className = 'sht-page-value'
  appendPageLabel(button, value)
  const input = makePageInput()
  input.title = desktopPageInputTitle
  input.hidden = true
  const editor = document.createElement('span')
  editor.className = 'sht-page-editor'
  editor.hidden = true
  appendPageLabel(editor, input)
  const measure = document.createElement('span')
  measure.className = 'sht-page-measure'
  measure.setAttribute('aria-hidden', 'true')
  display.append(button, editor, measure)
  return { display, button, input, editor, value, measure }
}

function bindDesktopPageEditor(controls: DesktopPageControls) {
  const { button, input } = controls
  button.addEventListener('click', () => editPage(controls))
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      // WebKit can clear isComposing before the Enter that confirms a candidate.
      if (event.isComposing || event.keyCode === 229) return
      event.preventDefault()
      jumpToPage(input)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      finishEditing(controls)
      button.focus()
    }
  })
  input.addEventListener('blur', () => finishEditing(controls))
  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid')
    input.title = desktopPageInputTitle
    updatePageNumber()
  })
}

function mountDesktopPageDisplay(display: HTMLDivElement) {
  const top = document.querySelector<HTMLElement>('#scrolltop')
  if (top) {
    top.classList.add('sht-page-toolbar')
    top.prepend(display)
    new MutationObserver(() => {
      if (display.hidden === isScrollTopVisible(top)) updatePageNumber()
    }).observe(top, { attributes: true, attributeFilter: ['style', 'class'] })
  } else document.body.append(display)
  window.addEventListener('scroll', updatePageNumber, { passive: true })
  window.addEventListener('resize', updatePageNumber, { passive: true })
}

export function initPageState() {
  if (document.querySelector('#page-number-display')) return
  if (isMobile()) { initMobilePageState(); return }
  page = parseInt(document.querySelector('.pg strong')?.textContent || new URLSearchParams(location.search).get('page') || '1', 10) || 1
  desktopPage = makeDesktopPageControls()
  bindDesktopPageEditor(desktopPage)
  mountDesktopPageDisplay(desktopPage.display)
  updatePageNumber()
  savePageState()
}
export function initWidthMode() { if (isMobile()) return; const button = document.querySelector<HTMLElement>('#switchwidth'); if (!button) return; const wide = () => (button.textContent || '').includes('窄版'); const cookie = (value: boolean) => { const prefix = document.cookie.match(/([a-zA-Z0-9]+_)widthauto=/)?.[1] || document.cookie.match(/([a-zA-Z0-9]+_)lastvisit=/)?.[1]; if (prefix) document.cookie = `${prefix}widthauto=${value ? 1 : -1}; expires=${new Date(Date.now() + 31536000000).toUTCString()}; path=/` }; const saved = localStorage.getItem(keys.width); if (saved && (saved === 'wide') !== wide()) { cookie(saved === 'wide'); button.click() } else if (!saved) localStorage.setItem(keys.width, wide() ? 'wide' : 'narrow'); button.addEventListener('click', () => setTimeout(() => localStorage.setItem(keys.width, wide() ? 'wide' : 'narrow'), 500)) }

function redirectMobilePageSelect(event: Event) {
  const select = event.target
  if (!(select instanceof HTMLSelectElement) || select.id !== 'dumppage') return
  const target = Number(select.value)
  if (!Number.isSafeInteger(target) || target < 1) return
  event.stopImmediatePropagation()
  location.assign(pageUrl(target))
}

function bindMobilePageEditor(button: HTMLButtonElement, form: HTMLFormElement, input: HTMLInputElement, cancel: HTMLButtonElement) {
  const close = () => {
    form.hidden = true
    button.hidden = false
    input.removeAttribute('aria-invalid')
  }
  cancel.addEventListener('click', close)
  button.addEventListener('click', () => {
    button.hidden = true
    form.hidden = false
    input.value = String(page)
    input.focus()
    input.select()
  })
  form.addEventListener('submit', event => {
    event.preventDefault()
    const target = pageInputTarget(input)
    if (target === null) {
      input.setAttribute('aria-invalid', 'true')
      input.focus()
      return
    }
    location.assign(pageUrl(target))
  })
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    }
  })
  input.addEventListener('input', () => input.removeAttribute('aria-invalid'))
}

function makeMobilePageDisplay() {
  const display = makePageDisplay()
  display.className = 'sht-mobile-page'
  const button = document.createElement('button')
  button.type = 'button'
  const form = document.createElement('form')
  form.hidden = true
  const input = makePageInput()
  input.enterKeyHint = 'go'
  const submit = document.createElement('button')
  submit.type = 'submit'
  submit.textContent = '跳转'
  const cancel = document.createElement('button')
  cancel.type = 'button'
  cancel.textContent = '取消'
  bindMobilePageEditor(button, form, input, cancel)
  form.append(input, submit, cancel)
  display.append(button, form)
  return { display, button }
}

function positionMobilePageDisplay(display: HTMLDivElement) {
  const controls = document.querySelector<HTMLElement>('.sht-mobile-controls')
  if (window.innerHeight < 440 && controls) {
    const keyword = controls.querySelector('.keyword-filter-container')
    if (display.parentElement !== controls || display.nextElementSibling !== keyword) controls.insertBefore(display, keyword)
  } else if (display.parentElement !== document.body) document.body.append(display)
  const viewport = window.visualViewport
  const visibleBottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight
  const menu = document.querySelector<HTMLElement>('#n5_fbhfcd, .footer_menu')?.getBoundingClientRect()
  const overlap = menu && menu.top < visibleBottom && menu.bottom > 0 ? visibleBottom - menu.top : 0
  display.style.setProperty('bottom', `${Math.max(12, window.innerHeight - visibleBottom + overlap + 12)}px`)
}

function initMobilePageState() {
  page = readPage()
  document.addEventListener('change', redirectMobilePageSelect, { capture: true })
  const { display, button } = makeMobilePageDisplay()
  document.body.append(display)
  const update = () => {
    button.textContent = `第 ${page} 页`
    button.setAttribute('aria-label', `当前第 ${page} 页，点击跳转`)
    positionMobilePageDisplay(display)
  }
  mobileUpdate = update
  window.addEventListener('resize', update, { passive: true })
  window.visualViewport?.addEventListener('resize', update, { passive: true })
  window.visualViewport?.addEventListener('scroll', update, { passive: true })
  update()
  savePageState()
}
