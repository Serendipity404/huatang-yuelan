import { isMobile, normalList, normalRows, pageUrl, titleSelector, makeMobileControls } from './layout.ts'
import { MobilePager } from './mobile-pager.ts'
import { makeInfiniteScrollToggle, makePanelButton } from './listing-controls.ts'
import { getSettings } from '../services/config.ts'
import { previewQueue, getPreview, fetchText } from '../services/fetch.ts'
import { decorateRead, extractTid, isRead, markRead } from './read.ts'
import { filterKeywords, makeKeywordControl } from './keyword.ts'
import { hasPreview, renderPreview } from './render.ts'
import { currentPage, setCurrentPage, updatePageNumber } from './state.ts'

function hideSpecial(root: ParentNode = document) {
  root.querySelectorAll('.n5_zdtys > ul, #threadlisttableid tbody[id^="stickthread_"]').forEach(row => {
    row.classList.add('sht-special-hidden')
  })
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
    void loadNormalPreview(row, link.href)
  })
  filterKeywords()
}
async function loadNormalPreview(row: HTMLElement, href: string) {
  try {
    const preview = await previewQueue.add(() => getPreview(href))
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
  } catch {
    row.dataset.shtPreviewReady = '' // Retry when the listing is processed again.
  }
}

function autoMarkFirst() {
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
function processNormalListing(root: ParentNode = document) {
  processNormalRows(root)
  autoMarkFirst()
}

class NormalPager {
  private next = ''
  private loading = false
  private enabled = false
  private loadedMore = false
  private readonly onScroll = () => {
    if (!this.enabled || this.loading || !this.next) return
    if (document.documentElement.scrollTop + window.innerHeight >= document.documentElement.scrollHeight - 500) {
      void this.requestNext()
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

  private async requestNext() {
    if (this.loading || !this.next) return
    this.loading = true
    this.indicator.textContent = '正在加载更多内容...'
    this.indicator.hidden = false
    this.indicator.removeAttribute('title')
    try {
      await this.loadNext(this.next)
      if (!this.next) this.indicator.textContent = '已加载全部内容'
    } catch (error) {
      this.indicator.textContent = '加载失败，滚动以重试'
      if (error instanceof Error) this.indicator.title = error.message
    } finally {
      this.loading = false
      if (this.next) setTimeout(() => { if (this.enabled) this.indicator.hidden = true }, 1500)
    }
  }

  private async loadNext(href: string) {
    const html = await fetchText(href)
    if (!this.enabled) return
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const rows = doc.querySelectorAll('table#threadlisttableid > tbody[id^="normalthread_"]')
    const table = document.querySelector('table#threadlisttableid')
    if (!table || !rows.length) throw new Error('无可追加主题')
    const fragment = document.createDocumentFragment()
    rows.forEach(row => { fragment.append(row) })
    table.append(fragment)
    this.loadedMore = true

    const pagination = doc.querySelector('.pg')
    const current = document.querySelector('.pg')
    if (pagination && current) current.replaceWith(pagination)
    const loadedPage = Number(pagination?.querySelector('strong')?.textContent) || currentPage() + 1
    setCurrentPage(loadedPage)
    this.next = pagination?.querySelector<HTMLAnchorElement>('a.nxt')?.href || ''
    processNormalListing()
  }
}

function setupNormalNavigation(nav: Element) {
  const pager = new NormalPager()
  const li = document.createElement('li')
  const { toggle, apply } = makeInfiniteScrollToggle('normalPageInfiniteScroll', false, enabled => {
    li.classList.toggle('sht-nav-active', enabled)
    if (enabled) pager.enable()
    else pager.disable()
  })
  toggle.className = 'sht-nav-link sht-nav-toggle'
  li.append(toggle)
  nav.append(li)
  apply()

  const settings = document.createElement('li')
  const button = makePanelButton('settings')
  button.className = 'sht-nav-link sht-nav-settings'
  settings.append(button)

  const filterLi = document.createElement('li')
  filterLi.className = 'sht-nav-filter'
  filterLi.append(makeKeywordControl('navigation'))
  nav.append(settings, filterLi)
}

export function initNormal() {
  if (!normalList()) return
  if (isMobile()) {
    initMobileNormal()
    return
  }
  const nav = document.querySelector('#nv ul')
  if (nav) setupNormalNavigation(nav)
  processNormalListing()
}

function initMobileNormal() {
  const controls = makeMobileControls()
  if (controls.dataset.shtReady) return
  controls.dataset.shtReady = '1'
  const pager = new MobilePager(false, processNormalListing)
  const { toggle, apply } = makeInfiniteScrollToggle('normalPageInfiniteScroll', false, enabled => {
    if (enabled) pager.enable()
    else pager.disable()
  })
  controls.append(makePanelButton('settings'), toggle, makeKeywordControl())
  updatePageNumber()
  processNormalListing()
  apply()
  window.addEventListener('sht:keywords-changed', () => void pager.ensureContent())
}
