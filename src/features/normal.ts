import { isMobile, normalList, normalRows, pageUrl, titleSelector, makeMobileControls } from './layout'
import { MobilePager } from './mobile-pager'
import { getSettings } from '../services/config'
import { previewQueue, getPreview, fetchText } from '../services/fetch'
import { decorateRead, extractTid, isRead, markRead } from './read'
import { filterKeywords, makeKeywordControl } from './keyword'
import { hasPreview, renderPreview } from './render'
import { currentPage, setCurrentPage, updatePageNumber } from './state'

function hideSpecial(root: ParentNode = document) {
  root.querySelectorAll('.n5_zdtys > ul, #threadlisttableid tbody[id^="stickthread_"]').forEach(row => row.classList.add('sht-special-hidden'))
  root.querySelectorAll<HTMLElement>(normalRows).forEach(row => {
    if (row.querySelector('em a')?.textContent?.includes('版务管理')) row.classList.add('sht-special-hidden')
  })
}
export function processNormalRows(root: ParentNode = document) {
  hideSpecial(root)
  root.querySelectorAll<HTMLElement>(normalRows).forEach(row => {
    if (row.dataset.shtPreviewReady || row.classList.contains('sht-special-hidden')) return
    const link = row.querySelector<HTMLAnchorElement>(titleSelector)
    if (!link) return
    row.dataset.shtPreviewReady = '1'
    decorateRead(link, row)
    void previewQueue.add(() => getPreview(link.href)).then(preview => {
      if (!row.isConnected || !hasPreview(preview)) return
      if (row.matches('.n5_htmk')) {
        const box = document.createElement('div')
        box.className = 'sht-mobile-preview'
        renderPreview(box, preview)
        row.querySelector('.n5_htnrys')?.append(box)
        if (box.querySelector('.sht-img-grid')) row.querySelector('.n5_htnrtp')?.classList.add('sht-special-hidden')
      } else {
        const tr = document.createElement('tr'), td = document.createElement('td')
        tr.className = 'imagePreviewRow'
        td.colSpan = 5
        td.className = 'sht-preview-cell'
        renderPreview(td, preview)
        tr.append(td)
        row.append(tr)
      }
      filterKeywords()
    }).catch(() => { row.dataset.shtPreviewReady = '' /* retried on next page event */ })
  })
  filterKeywords()
}
export function autoMarkFirst() {
  if (!getSettings().autoMarkFirstPost || currentPage() !== 1) return
  const params = new URLSearchParams(location.search)
  const direction = params.get('ascdesc')?.toLowerCase() || 'desc'
  const filter = params.get('filter')
  if (params.get('orderby') !== 'dateline' || direction !== 'desc' || (filter && filter !== 'author')) return
  for (const row of document.querySelectorAll<HTMLElement>(normalRows)) {
    if (row.classList.contains('sht-special-hidden')) continue
    const link = row.querySelector<HTMLAnchorElement>(titleSelector), tid = link && extractTid(link.href)
    if (!tid) continue
    if (!isRead(tid)) { markRead(tid); row.classList.add('sht-post-read') }
    break
  }
}
class NormalPager {
  private next = ''
  private loading = false
  private enabled = false
  private loadedMore = false
  private readonly onScroll = () => {
    if (!this.enabled || this.loading || !this.next) return
    if (document.documentElement.scrollTop + window.innerHeight >= document.documentElement.scrollHeight - 500) {
      void this.loadNext()
    }
  }
  private indicator = document.createElement('div')

  constructor() {
    this.indicator.className = 'sht-loading-indicator'
    this.indicator.hidden = true
  }

  enable() {
    if (this.enabled) return
    this.enabled = true
    this.next = document.querySelector<HTMLAnchorElement>('.pg a.nxt')?.href || ''
    if (!this.next) return
    document.querySelector('#threadlist')?.after(this.indicator)
    window.addEventListener('scroll', this.onScroll, { passive: true })
  }

  disable() {
    if (!this.enabled) return
    this.enabled = false
    window.removeEventListener('scroll', this.onScroll)
    this.indicator.hidden = true
    if (this.loadedMore) location.assign(pageUrl(currentPage()))
  }

  private async loadNext() {
    if (this.loading || !this.next) return
    this.loading = true
    this.indicator.textContent = '正在加载更多内容...'
    this.indicator.hidden = false
    try {
      const html = await fetchText(this.next)
      if (!this.enabled) return
      const doc = new DOMParser().parseFromString(html, 'text/html')
      const rows = doc.querySelectorAll('table#threadlisttableid > tbody[id^="normalthread_"]')
      const table = document.querySelector('table#threadlisttableid')
      if (!table || !rows.length) throw new Error('无可追加主题')
      const fragment = document.createDocumentFragment()
      rows.forEach(row => fragment.append(row))
      table.append(fragment)
      this.loadedMore = true

      const pagination = doc.querySelector('.pg')
      const current = document.querySelector('.pg')
      if (pagination && current) current.replaceWith(pagination)
      const loadedPage = Number(pagination?.querySelector('strong')?.textContent) || currentPage() + 1
      setCurrentPage(loadedPage)
      this.next = pagination?.querySelector<HTMLAnchorElement>('a.nxt')?.href || ''
      processNormalRows()
      autoMarkFirst()
    } catch (error) {
      this.indicator.textContent = '加载失败，滚动以重试'
      console.warn('[花堂悦览] 普通版块翻页失败', error)
    } finally {
      this.loading = false
      if (this.next) setTimeout(() => { if (this.enabled) this.indicator.hidden = true }, 1500)
      else this.indicator.textContent = '已加载全部内容'
    }
  }
}
export function initNormal() {
  if (!normalList()) return
  if (isMobile()) { initMobileNormal(); return }

  const nav = document.querySelector('#nv ul')
  if (nav) {
    const pager = new NormalPager()
    const li = document.createElement('li')
    const toggle = document.createElement('button')
    toggle.type = 'button'
    toggle.className = 'sht-nav-link sht-nav-toggle'
    toggle.textContent = '无缝翻页'
    li.append(toggle)
    nav.append(li)

    let enabled = localStorage.getItem('normalPageInfiniteScroll') === 'true'
    const paint = () => {
      li.classList.toggle('sht-nav-active', enabled)
      toggle.setAttribute('aria-pressed', String(enabled))
    }
    toggle.addEventListener('click', () => {
      enabled = !enabled
      localStorage.setItem('normalPageInfiniteScroll', String(enabled))
      paint()
      if (enabled) pager.enable()
      else pager.disable()
    })
    paint()
    if (enabled) pager.enable()

    const settings = document.createElement('li')
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'sht-nav-link sht-nav-settings'
    button.textContent = '脚本设置'
    button.addEventListener('click', () => window.dispatchEvent(new Event('sht:settings')))
    settings.append(button)
    nav.append(settings)

    const filterLi = document.createElement('li')
    filterLi.className = 'sht-nav-filter'
    filterLi.append(makeKeywordControl(true))
    nav.append(filterLi)
  }
  processNormalRows()
  autoMarkFirst()
}

function initMobileNormal() {
  const controls = makeMobileControls()
  if (controls.dataset.shtReady) return
  controls.dataset.shtReady = '1'
  const pager = new MobilePager(false, root => { processNormalRows(root); autoMarkFirst() })
  const toggle = document.createElement('button')
  toggle.type = 'button'
  let enabled = localStorage.getItem('normalPageInfiniteScroll') === 'true'
  const paint = () => {
    toggle.textContent = '无缝翻页'
    toggle.setAttribute('aria-pressed', String(enabled))
    if (enabled) pager.enable(); else pager.disable()
  }
  toggle.addEventListener('click', () => { enabled = !enabled; localStorage.setItem('normalPageInfiniteScroll', String(enabled)); paint() })
  const settings = document.createElement('button')
  settings.type = 'button'
  settings.textContent = '脚本设置'
  settings.addEventListener('click', () => window.dispatchEvent(new Event('sht:settings')))
  controls.append(settings, toggle, makeKeywordControl())
  updatePageNumber()
  processNormalRows()
  autoMarkFirst()
  paint()
  window.addEventListener('sht:keywords-changed', () => void pager.ensureContent())
}
