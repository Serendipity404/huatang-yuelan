import { GM_getValue, GM_setValue } from '$'
import { keys } from '../services/config'
const MAX = 10000
const read = new Set<string>()
let initialized = false
export function extractTid(href: string): string | null { return href.match(/[?&]tid=(\d+)/)?.[1] || href.match(/thread-(\d+)-/)?.[1] || null }
export function initRead() { if (initialized) return; initialized = true; try { const raw = typeof GM_getValue === 'function' ? GM_getValue(keys.read, '') as string : ''; const stored = raw || localStorage.getItem(keys.read) || '[]'; const list: unknown = JSON.parse(stored); if (Array.isArray(list)) list.forEach(value => read.add(String(value))) } catch { /* corrupted old storage */ } }
function save() { while (read.size > MAX) read.delete(read.values().next().value!); const value = JSON.stringify([...read]); try { if (typeof GM_setValue === 'function') GM_setValue(keys.read, value); else localStorage.setItem(keys.read, value) } catch { localStorage.setItem(keys.read, value) } }
export function isRead(tid: string) { return read.has(tid) }
export function markRead(tid: string) { if (read.has(tid)) return; read.add(tid); save() }
export function toggleRead(tid: string) { if (read.has(tid)) read.delete(tid); else read.add(tid); save(); return read.has(tid) }
export function decorateRead(link: HTMLAnchorElement, row: HTMLElement) {
  const tid = extractTid(link.href)
  if (!tid || row.dataset.shtReadReady) return
  row.dataset.shtReadReady = '1'
  row.classList.toggle('sht-post-read', isRead(tid))
  const mark = () => { markRead(tid); row.classList.add('sht-post-read') }
  link.addEventListener('mousedown', mark)
  link.addEventListener('click', mark)
  const cell = row.querySelector('td.icn'), img = cell?.querySelector('img')
  const mobile = row.matches('.n5_htmk, .n5_ssnrys > ul > li')
  if (img || mobile) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'sht-read-icon'
    button.title = '点击标记/取消已读'
    const paint = () => { button.setAttribute('aria-label', isRead(tid) ? '取消已读' : '标记已读'); button.setAttribute('aria-pressed', String(isRead(tid))) }
    if (img) { img.parentNode?.insertBefore(button, img); button.append(img) }
    else (row.querySelector('.n5_htmktb') || row).append(button)
    button.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); row.classList.toggle('sht-post-read', toggleRead(tid)); paint() })
    link.addEventListener('click', paint)
    paint()
  }
}
