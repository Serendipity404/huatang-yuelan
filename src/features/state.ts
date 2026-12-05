import { isMobile, pageUrl, readPage } from './layout'
import { keys } from '../services/config'
let page = 1
export function setCurrentPage(value: number) { if (Number.isFinite(value) && value >= 1) page = value; updatePageNumber(); savePageState() }
export function currentPage() { return page }
export function savePageState() { if (location.pathname.endsWith('search.php')) { const term = document.querySelector('.sttl .emfont')?.textContent || new URLSearchParams(location.search).get('kw') || document.querySelector<HTMLInputElement>('#scform_srchtxt')?.value || ''; const url = new URL(location.href); url.searchParams.delete('page'); localStorage.setItem('lastSearchState', JSON.stringify({ keyword: term, page: String(page), baseUrl: url.pathname + url.search })) } else { const sectionName = document.querySelector('#pt .z a:last-of-type, .n5_tbys .dqym')?.textContent || ''; if (sectionName) { const pageLink = document.querySelector<HTMLAnchorElement>('.pg a[href*="page="], .pg a[href*="-"], .page a[href*="page="]'); localStorage.setItem('lastForumState', JSON.stringify({ sectionName, page: String(page), urlTemplate: pageLink?.href.replace(/([?&]page=)\d+/, '$1__PAGE__').replace(/-\d+\.html/, '-__PAGE__.html') || null })) } } }
let display: HTMLDivElement | null = null
let pageButton: HTMLButtonElement | null = null
let pageInput: HTMLInputElement | null = null
let pageEditor: HTMLSpanElement | null = null
let pageValue: HTMLSpanElement | null = null
let pageMeasure: HTMLSpanElement | null = null
function finishEditing() {
  if (!pageButton || !pageInput) return
  pageInput.hidden = true
  if (pageEditor) pageEditor.hidden = true
  pageInput.removeAttribute('aria-invalid')
  pageInput.title = '输入页码，Enter 跳转，Esc 取消'
  pageButton.hidden = false
  updatePageNumber()
}
function editPage() {
  if (!pageButton || !pageInput) return
  pageButton.hidden = true
  pageInput.hidden = false
  if (pageEditor) pageEditor.hidden = false
  pageInput.value = String(page)
  pageInput.focus()
  pageInput.select()
  updatePageNumber()
}
function jumpToPage() {
  if (!pageInput) return
  const value = pageInput.value.trim(), target = Number(value)
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(target) || target < 1) {
    pageInput.setAttribute('aria-invalid', 'true')
    pageInput.title = '请输入大于 0 的整数页码'
    pageInput.select()
    return
  }
  const url = new URL(location.href)
  if (/\/forum-\d+-\d+\.html$/.test(url.pathname)) {
    url.pathname = url.pathname.replace(/-\d+\.html$/, `-${target}.html`)
    url.searchParams.delete('page')
  } else {
    url.searchParams.set('page', String(target))
  }
  location.assign(url.href)
}
export function updatePageNumber() {
  if (isMobile()) { mobileUpdate?.(); return }
  if (!display || !pageButton || !pageInput || !pageValue || !pageMeasure) return
  pageValue.textContent = String(page)
  const top = document.querySelector<HTMLElement>('#scrolltop')
  if (!top || getComputedStyle(top).visibility === 'hidden' || top.offsetHeight === 0) { display.hidden = true; return }
  display.hidden = false
  pageMeasure.textContent = String(page)
  const currentWidth = pageMeasure.getBoundingClientRect().width
  pageMeasure.textContent = pageInput.hidden ? String(page) : pageInput.value || '0'
  const numberWidth = Math.ceil(Math.max(currentWidth, pageMeasure.getBoundingClientRect().width)) + 6
  pageInput.style.width = `${numberWidth}px`
  pageValue.style.width = `${numberWidth}px`
  const toolbarWidth = Math.max(72, 34 + numberWidth)
  const content = document.querySelector<HTMLElement>('#wp') || document.querySelector<HTMLElement>('#ct')
  const contentRight = content?.getBoundingClientRect().right || parseFloat(top.style.left) || top.getBoundingClientRect().left
  const left = Math.max(8, Math.min(contentRight + 8, window.innerWidth - toolbarWidth - 8))
  top.style.setProperty('--sht-toolbar-width', `${toolbarWidth}px`)
  top.style.setProperty('--sht-toolbar-left', `${left}px`)
}
export function initPageState() {
  if (document.getElementById('page-number-display')) return
  if (isMobile()) { initMobilePageState(); return }
  page = parseInt(document.querySelector('.pg strong')?.textContent || new URLSearchParams(location.search).get('page') || '1', 10) || 1
  display = document.createElement('div')
  display.id = 'page-number-display'
  display.hidden = true
  pageButton = document.createElement('button')
  pageButton.type = 'button'
  pageButton.title = '点击输入页码'
  pageButton.setAttribute('aria-label', '跳转到指定页')
  const buttonPrefix = document.createElement('span'), buttonSuffix = document.createElement('span')
  buttonPrefix.textContent = '第'
  buttonSuffix.textContent = '页'
  pageValue = document.createElement('span')
  pageValue.className = 'sht-page-value'
  pageButton.append(buttonPrefix, pageValue, buttonSuffix)
  pageButton.addEventListener('click', editPage)
  pageInput = document.createElement('input')
  pageInput.type = 'text'
  pageInput.inputMode = 'numeric'
  pageInput.setAttribute('aria-label', '目标页码')
  pageInput.title = '输入页码，Enter 跳转，Esc 取消'
  pageInput.hidden = true
  pageInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); jumpToPage() }
    else if (event.key === 'Escape') { event.preventDefault(); finishEditing(); pageButton?.focus() }
  })
  pageInput.addEventListener('blur', finishEditing)
  pageInput.addEventListener('input', () => {
    pageInput?.removeAttribute('aria-invalid')
    if (pageInput) pageInput.title = '输入页码，Enter 跳转，Esc 取消'
    updatePageNumber()
  })
  pageEditor = document.createElement('span')
  pageEditor.className = 'sht-page-editor'
  pageEditor.hidden = true
  const prefix = document.createElement('span'), suffix = document.createElement('span')
  prefix.textContent = '第'
  suffix.textContent = '页'
  pageEditor.append(prefix, pageInput, suffix)
  pageMeasure = document.createElement('span')
  pageMeasure.className = 'sht-page-measure'
  pageMeasure.setAttribute('aria-hidden', 'true')
  display.append(pageButton, pageEditor, pageMeasure)
  const top = document.querySelector<HTMLElement>('#scrolltop')
  if (top) {
    top.classList.add('sht-page-toolbar')
    top.prepend(display)
  } else document.body.append(display)
  window.addEventListener('scroll', updatePageNumber, { passive: true })
  window.addEventListener('resize', updatePageNumber, { passive: true })
  if (top) new MutationObserver(() => {
    const hidden = getComputedStyle(top).visibility === 'hidden' || top.offsetHeight === 0
    if (display && display.hidden !== hidden) updatePageNumber()
  }).observe(top, { attributes: true, attributeFilter: ['style', 'class'] })
  updatePageNumber()
  savePageState()
}
export function initWidthMode() { if (isMobile()) return; const button = document.getElementById('switchwidth'); if (!button) return; const wide = () => (button.textContent || '').includes('窄版'); const cookie = (value: boolean) => { const prefix = document.cookie.match(/([a-zA-Z0-9]+_)widthauto=/)?.[1] || document.cookie.match(/([a-zA-Z0-9]+_)lastvisit=/)?.[1]; if (prefix) document.cookie = `${prefix}widthauto=${value ? 1 : -1}; expires=${new Date(Date.now() + 31536000000).toUTCString()}; path=/` }; const saved = localStorage.getItem(keys.width); if (saved && (saved === 'wide') !== wide()) { cookie(saved === 'wide'); button.click() } else if (!saved) localStorage.setItem(keys.width, wide() ? 'wide' : 'narrow'); button.addEventListener('click', () => setTimeout(() => localStorage.setItem(keys.width, wide() ? 'wide' : 'narrow'), 500)) }

function initMobilePageState() {
  page = readPage()
  document.addEventListener('change', event => {
    const select = event.target
    if (!(select instanceof HTMLSelectElement) || select.id !== 'dumppage') return
    const target = Number(select.value)
    if (!Number.isSafeInteger(target) || target < 1) return
    event.stopImmediatePropagation()
    location.assign(pageUrl(target))
  }, { capture: true })
  display = document.createElement('div')
  display.id = 'page-number-display'
  display.className = 'sht-mobile-page'
  const button = document.createElement('button')
  button.type = 'button'
  const form = document.createElement('form')
  form.hidden = true
  const input = document.createElement('input')
  input.type = 'text'
  input.inputMode = 'numeric'
  input.enterKeyHint = 'go'
  input.setAttribute('aria-label', '目标页码')
  const submit = document.createElement('button')
  submit.type = 'submit'
  submit.textContent = '跳转'
  const cancel = document.createElement('button')
  cancel.type = 'button'
  cancel.textContent = '取消'
  const close = () => { form.hidden = true; button.hidden = false; input.removeAttribute('aria-invalid') }
  cancel.addEventListener('click', close)
  button.addEventListener('click', () => {
    button.hidden = true; form.hidden = false; input.value = String(page); input.focus(); input.select()
  })
  form.addEventListener('submit', event => {
    event.preventDefault()
    const value = input.value.trim(), target = Number(value)
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(target) || target < 1) {
      input.setAttribute('aria-invalid', 'true'); input.focus(); return
    }
    location.assign(pageUrl(target))
  })
  input.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); close() } })
  input.addEventListener('input', () => input.removeAttribute('aria-invalid'))
  form.append(input, submit, cancel)
  display.append(button, form)
  document.body.append(display)
  const update = () => {
    button.textContent = `第 ${page} 页`
    button.setAttribute('aria-label', `当前第 ${page} 页，点击跳转`)
    const controls = document.querySelector<HTMLElement>('.sht-mobile-controls')
    if (window.innerHeight < 440 && controls) {
      const keyword = controls.querySelector('.keyword-filter-container')
      if (display?.parentElement !== controls || display.nextElementSibling !== keyword) controls.insertBefore(display!, keyword)
    } else if (display?.parentElement !== document.body) document.body.append(display!)
    const viewport = window.visualViewport
    const visibleBottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight
    const menu = document.querySelector<HTMLElement>('#n5_fbhfcd, .footer_menu')?.getBoundingClientRect()
    const overlap = menu && menu.top < visibleBottom && menu.bottom > 0 ? visibleBottom - menu.top : 0
    display?.style.setProperty('bottom', `${Math.max(12, window.innerHeight - visibleBottom + overlap + 12)}px`)
  }
  // Keep the existing module's updatePageNumber API usable by both layouts.
  mobileUpdate = update
  window.addEventListener('resize', update, { passive: true })
  window.visualViewport?.addEventListener('resize', update, { passive: true })
  window.visualViewport?.addEventListener('scroll', update, { passive: true })
  update()
  savePageState()
}
let mobileUpdate: (() => void) | undefined
