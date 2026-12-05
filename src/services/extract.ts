export interface Links { ed2k: string[]; magnet: string[]; xunlei: string[]; baidu: string[] }
export interface Attachment { name: string; url: string; size: string; permission: string }
export interface Preview { images: string[]; links: Links; attachments: Attachment[]; forumId?: string; hidden?: boolean }
export function extractLinks(doc: Document): Links {
  const sets = { ed2k: new Set<string>(), magnet: new Set<string>(), xunlei: new Set<string>(), baidu: new Set<string>() }
  const add = (value: string) => { if (/^ed2k:\/\//i.test(value)) sets.ed2k.add(value); else if (/^magnet:\?/i.test(value)) sets.magnet.add(value); else if (/^https?:\/\/pan\.xunlei\.com\//i.test(value)) sets.xunlei.add(value); else if (/^https?:\/\/pan\.baidu\.com\//i.test(value)) sets.baidu.add(value) }
  doc.querySelectorAll('a[href]').forEach(a => { const href = a.getAttribute('href') || ''; if (/^(ed2k:|magnet:|https?:\/\/pan\.(xunlei|baidu)\.com\/)/i.test(href)) { const code = a.parentElement?.textContent?.match(/提取码[：:]\s*([a-zA-Z0-9]+)/)?.[1]; add(code && /^https?:\/\/pan\./i.test(href) && !href.includes('?pwd=') ? `${href}?pwd=${code}` : href) } })
  const text = doc.body?.textContent || ''
  for (const value of text.match(/ed2k:\/\/\|file\|[^|]+\|\d+\|[a-f0-9]{32}\|(?:[^|/]+\|)*\//gi) || []) add(value)
  const content = doc.querySelector('.t_f, #postmessage, .pcb, .message')?.textContent || text
  for (const value of content.match(/magnet:\?xt=urn:btih:[a-z0-9]{32,40}(?:&[^\s<>"']+)?/gi) || []) add(value)
  doc.querySelectorAll('.blockcode').forEach(block => { const code = block.textContent || ''; for (const value of code.match(/https:\/\/pan\.(?:xunlei|baidu)\.com\/s\/[a-zA-Z0-9_-]+/g) || []) add(value); if (!sets.magnet.size) for (const hash of code.match(/\b[a-fA-F0-9]{40}\b/g)?.slice(0, 3) || []) add(`magnet:?xt=urn:btih:${hash}`) })
  if (!sets.magnet.size) for (const hash of content.match(/\b[a-fA-F0-9]{40}\b/g)?.slice(0, 3) || []) add(`magnet:?xt=urn:btih:${hash}`)
  return { ed2k: [...sets.ed2k], magnet: [...sets.magnet], xunlei: [...sets.xunlei], baidu: [...sets.baidu] }
}
export const hasLinks = (links: Links) => Object.values(links).some(list => list.length > 0)
export function extractPreview(doc: Document, pageUrl: string): Preview {
  const message = doc.querySelector<HTMLElement>('.message')
  const scope = message?.parentElement || doc
  const imageRoot = message || doc
  const images = [...imageRoot.querySelectorAll<HTMLImageElement>(message ? 'img:not(.smilie):not([smilieid])' : 'img.zoom[file]')].filter(img => { const file = img.getAttribute('file') || img.getAttribute('data-original') || img.getAttribute('src') || ''; return !!file && !/^(data:|javascript:)/i.test(file) && !file.includes('static') && parseInt(img.getAttribute('width') || '0') !== 430 && !(file.toLowerCase().endsWith('.png') && /7pzzv\.us|iili\.io/.test(file)) }).map(img => { try { return new URL(img.getAttribute('file') || img.getAttribute('data-original') || img.getAttribute('src') || '', pageUrl).href } catch { return '' } }).filter(Boolean)
  const attachments: Attachment[] = []
  scope.querySelectorAll<HTMLAnchorElement>('a[href*="mod=attachment"]').forEach(a => { const name = a.textContent?.trim() || ''; if (!/\.(txt|zip|rar|7z|gz|tar)$/i.test(name) || attachments.some(item => item.name === name)) return; const href = a.getAttribute('href'); if (!href) return; const span = a.closest<HTMLElement>('span[id^="attach_"]'), tip = span && doc.getElementById(`${span.id}_menu`), tipText = tip?.textContent || a.parentElement?.textContent || ''; attachments.push({ name, url: new URL(href, pageUrl).href, size: tipText.match(/\d+(?:\.\d+)?\s*(?:KB|MB|GB|Bytes|字节)/i)?.[0] || '', permission: tipText.match(/阅读权限[:：]\s*(\d+)/)?.[1] || '' }) })
  const result: Preview = { images: [...new Set(images)], links: extractLinks(doc), attachments }
  if (message) {
    // Restrict link extraction to the first post, excluding replies and page adverts.
    const first = document.implementation.createHTMLDocument('')
    first.body.append(message.cloneNode(true))
    result.links = extractLinks(first)
    const href = doc.querySelector('a.back_btn[href*="mod=forumdisplay"]')?.getAttribute('href')
    const fid = href && new URL(href, pageUrl).searchParams.get('fid')
    if (fid && /^\d+$/.test(fid)) result.forumId = fid
  }
  const bodyText = (message || doc.querySelector('.t_f, .pcb') || doc.body)?.textContent || ''
  if (/该主题需要回复才能浏览|回复可见|权限不足|您无权访问|积分不足|购买主题|付费内容|需要权限/.test(bodyText) || doc.querySelector('.locked,.permission-denied,.reply-to-view')) result.hidden = true
  return result
}
