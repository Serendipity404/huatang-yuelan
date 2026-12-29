export const normalRows = '#threadlisttableid tbody[id^="normalthread_"], .threadlist.n5-ztlb > .n5_htmk'
export const searchRows = '#threadlist > ul > li.pbw, .n5_ssnrys > ul > li'
export const titleSelector = 'a.s.xst, .xs3 a[href*="thread"], .n5_htnrbt a, :scope > a[href*="mod=viewthread"], :scope > a[href*="thread-"]'
export function isMobile(doc: ParentNode = document) {
  return doc.querySelector('.n5_tbys, .n5_ssnrys, .threadlist.n5-ztlb') !== null
}
export function normalList(doc: ParentNode = document) { return doc.querySelector<HTMLElement>('#threadlisttableid, .threadlist.n5-ztlb') }
export function searchList(doc: ParentNode = document) { return doc.querySelector<HTMLElement>('#threadlist > ul, .n5_ssnrys > ul') }
export function readPage(doc: ParentNode = document) {
  return Number(doc.querySelector<HTMLSelectElement>('#dumppage')?.value || doc.querySelector('.pg strong')?.textContent || new URLSearchParams(location.search).get('page') || 1)
}
export function pagination(doc: ParentNode = document) { return doc.querySelector<HTMLElement>('.page, .pg') }
export function nextPage(doc: ParentNode = document, base = location.href) {
  const pager = pagination(doc)
  const next = pager?.querySelector<HTMLAnchorElement>('a.nxt') || [...(pager?.querySelectorAll<HTMLAnchorElement>('a[href]') || [])].find(a => a.textContent?.trim() === '下一页')
  const href = next?.getAttribute('href')
  if (!href || /^(javascript:|#)/i.test(href)) return ''
  const url = new URL(href, base)
  // The mobile template sometimes omits mobile=2 on its generated links.
  if (isMobile(doc)) url.searchParams.set('mobile', '2')
  return url.href
}
export function pageUrl(target: number, base = location.href) {
  let url: URL
  try {
    url = new URL(base)
  } catch (cause) {
    throw new TypeError('无法解析原始分页地址', { cause })
  }
  if (/\/forum-\d+-\d+\.html$/.test(url.pathname)) {
    url.pathname = url.pathname.replace(/-\d+\.html$/, `-${target}.html`)
    url.searchParams.delete('page')
  } else url.searchParams.set('page', String(target))
  if (isMobile()) url.searchParams.set('mobile', '2')
  return url.href
}
export function makeMobileControls() {
  let controls = document.querySelector<HTMLElement>('.sht-mobile-controls')
  if (controls) return controls
  document.body.classList.add('sht-mobile')
  controls = document.createElement('div')
  controls.className = 'sht-mobile-controls'
  controls.setAttribute('aria-label', '预览脚本工具')
  const anchor = document.querySelector('.n5_zdtys, .n5_ssnrys') || normalList()
  anchor?.before(controls)
  return controls
}
