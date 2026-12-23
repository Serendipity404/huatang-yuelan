import { fetchText } from '../services/fetch'
import { extractTid } from './read'
import { nextPage, normalList, pagination, readPage, searchList, titleSelector } from './layout'
import { setCurrentPage } from './state'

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
  constructor(private search: boolean, private process: (root: ParentNode) => void | Promise<unknown>) {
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
      const seen = new Set([...list.children].map(row => { const a = row.querySelector<HTMLAnchorElement>(titleSelector); return a && extractTid(a.href) }))
      for (const row of [...source.children]) {
        const link = row.querySelector<HTMLAnchorElement>(titleSelector), tid = link && extractTid(link.href)
        if (!tid || seen.has(tid)) continue
        seen.add(tid)
        // Parsed documents do not retain the fetched page as their base URL.
        row.querySelectorAll<HTMLAnchorElement>('a[href]').forEach(a => {
          a.setAttribute('href', new URL(a.getAttribute('href')!, requested).href)
        })
        list.append(row)
      }
      const loadedPage = doc.querySelector('#dumppage, .pg strong') ? readPage(doc) : Number(new URL(requested).searchParams.get('page'))
      const next = nextPage(doc, requested)
      const newPager = pagination(doc), oldPager = pagination()
      if (newPager) {
        newPager.querySelectorAll<HTMLAnchorElement>('a[href]').forEach(a => {
          const href = a.getAttribute('href')!
          if (!/^(javascript:|#)/i.test(href)) a.href = new URL(href, requested).href
        })
        if (oldPager) oldPager.replaceWith(newPager)
        else list.after(newPager)
      }
      setCurrentPage(loadedPage || Number(new URL(requested).searchParams.get('page')))
      this.next = next !== requested ? next : ''
      await this.process(list)
      this.indicator.textContent = this.next ? '加载更多' : '已加载全部内容'
      this.indicator.hidden = !!this.next && this.consecutive < 10
    } catch (error) {
      this.failed = true
      this.indicator.textContent = '加载失败，点击重试'
      console.warn('[花堂悦览] 手机版翻页失败', error)
    } finally {
      this.loading = false
      this.indicator.disabled = !this.next
      if (this.enabled && !this.failed) setTimeout(() => void this.ensureContent(), 300)
    }
  }
}
