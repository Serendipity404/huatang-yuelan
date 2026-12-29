import { fetchText } from '../services/fetch.ts'
import { extractTid } from './read.ts'
import { nextPage, normalList, pagination, readPage, searchList, titleSelector } from './layout.ts'
import { setCurrentPage } from './state.ts'

function rowThreadId(row: Element) {
  const link = row.querySelector<HTMLAnchorElement>(titleSelector)
  return link ? extractTid(link.href) : null
}

function appendNewRows(source: HTMLElement, list: HTMLElement, requested: string) {
  const seen = new Set(Array.from(list.children, rowThreadId))
  // Snapshot the live children before moving them out of the fetched list.
  for (const row of source.querySelectorAll(':scope > *')) {
    const tid = rowThreadId(row)
    if (!tid || seen.has(tid)) continue
    seen.add(tid)
    // Parsed documents do not retain the fetched page as their base URL.
    row.querySelectorAll<HTMLAnchorElement>('a[href]').forEach(link => {
      const href = link.getAttribute('href')
      if (href !== null) link.setAttribute('href', new URL(href, requested).href)
    })
    list.append(row)
  }
}

function replacePagination(doc: Document, list: HTMLElement, requested: string) {
  const pager = pagination(doc)
  if (!pager) return
  pager.querySelectorAll<HTMLAnchorElement>('a[href]').forEach(link => {
    const href = link.getAttribute('href')
    if (href !== null && !/^(javascript:|#)/i.test(href)) link.href = new URL(href, requested).href
  })
  const oldPager = pagination()
  if (oldPager) oldPager.replaceWith(pager)
  else list.after(pager)
}

function loadedPageNumber(doc: Document, requested: URL) {
  const page = doc.querySelector('#dumppage, .pg strong') ? readPage(doc) : 0
  return page || Number(requested.searchParams.get('page'))
}

export class MobilePager {
  private enabled = false
  private loading = false
  private next = ''
  private consecutive = 0
  private failed = false
  private indicator = document.createElement('button')
  private onScroll = () => {
    this.consecutive = 0
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 600) void this.loadNext()
  }
  constructor(private search: boolean, private process: (root: ParentNode) => unknown) {
    this.indicator.type = 'button'
    this.indicator.className = 'sht-loading-indicator sht-mobile-load'
    this.indicator.hidden = true
    this.indicator.addEventListener('click', () => { this.consecutive = 0; this.failed = false; void this.loadNext() })
  }
  private list(doc: ParentNode = document) { return this.search ? searchList(doc) : normalList(doc) }
  enable() {
    if (this.enabled) return
    this.enabled = true
    this.next = nextPage()
    this.list()?.after(this.indicator)
    window.addEventListener('scroll', this.onScroll, { passive: true })
    void this.ensureContent()
  }
  disable() {
    this.enabled = false
    window.removeEventListener('scroll', this.onScroll)
    this.indicator.hidden = true
  }
  async ensureContent() {
    const list = this.list()
    if (!this.enabled || this.loading || this.failed || !this.next || !list || this.consecutive >= 10) return
    const visible = [...list.children].filter(x => x.matches(this.search ? 'li' : '.n5_htmk') && !x.classList.contains('sht-keyword-hidden') && !x.classList.contains('sht-special-hidden'))
    if (visible.length < 8 || window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 600) {
      this.consecutive++
      await this.loadNext()
    }
  }
  async loadNext() {
    if (!this.enabled || this.loading || !this.next) return
    this.loading = true
    this.failed = false
    this.indicator.hidden = false
    this.indicator.disabled = true
    this.indicator.textContent = '正在加载…'
    try {
      const requested = this.next
      const doc = new DOMParser().parseFromString(await fetchText(requested), 'text/html')
      if (!this.enabled) return
      const source = this.list(doc), list = this.list()
      if (!source || !list) throw new Error('未找到帖子列表，请确认登录状态后重试')
      appendNewRows(source, list, requested)
      const loadedPage = loadedPageNumber(doc, new URL(requested))
      const next = nextPage(doc, requested)
      replacePagination(doc, list, requested)
      setCurrentPage(loadedPage)
      this.next = next !== requested ? next : ''
      await this.process(list)
      this.indicator.textContent = this.next ? '加载更多' : '已加载全部内容'
      this.indicator.hidden = this.next !== '' && this.consecutive < 10
    } catch {
      this.failed = true
      this.indicator.textContent = '加载失败，点击重试'
    } finally {
      this.loading = false
      this.indicator.disabled = !this.next
      if (this.enabled && !this.failed) setTimeout(() => void this.ensureContent(), 300)
    }
  }
}
