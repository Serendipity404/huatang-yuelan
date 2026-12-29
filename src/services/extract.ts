export interface Links { ed2k: string[]; magnet: string[]; xunlei: string[]; baidu: string[] }
export interface Attachment { name: string; url: string; size: string; permission: string }
export interface Preview { images: string[]; links: Links; attachments: Attachment[]; forumId?: string; hidden?: boolean }

type LinkSets = { [Kind in keyof Links]: Set<string> }

function addLink(links: LinkSets, value: string) {
  if (/^ed2k:\/\//i.test(value)) links.ed2k.add(value)
  else if (/^magnet:\?/i.test(value)) links.magnet.add(value)
  else if (/^https?:\/\/pan\.xunlei\.com\//i.test(value)) links.xunlei.add(value)
  else if (/^https?:\/\/pan\.baidu\.com\//i.test(value)) links.baidu.add(value)
}

function addAnchorLinks(doc: Document, links: LinkSets) {
  for (const anchor of doc.querySelectorAll('a[href]')) {
    const href = anchor.getAttribute('href') || ''
    if (!/^(ed2k:|magnet:|https?:\/\/pan\.(xunlei|baidu)\.com\/)/i.test(href)) continue
    const code = anchor.parentElement?.textContent?.match(/提取码[：:]\s*([a-zA-Z0-9]+)/)?.[1]
    const includeCode = code && /^https?:\/\/pan\./i.test(href) && !href.includes('?pwd=')
    addLink(links, includeCode ? `${href}?pwd=${code}` : href)
  }
}

function addMagnetHashes(text: string, magnets: Set<string>) {
  if (magnets.size) return
  for (const hash of text.match(/\b[a-fA-F0-9]{40}\b/g)?.slice(0, 3) || []) {
    magnets.add(`magnet:?xt=urn:btih:${hash}`)
  }
}

function addBlockCodeLinks(doc: Document, links: LinkSets) {
  for (const block of doc.querySelectorAll('.blockcode')) {
    const code = block.textContent || ''
    for (const value of code.match(/https:\/\/pan\.(?:xunlei|baidu)\.com\/s\/[a-zA-Z0-9_-]+/g) || []) {
      addLink(links, value)
    }
    addMagnetHashes(code, links.magnet)
  }
}

function extractLinks(doc: Document): Links {
  const links: LinkSets = { ed2k: new Set(), magnet: new Set(), xunlei: new Set(), baidu: new Set() }
  addAnchorLinks(doc, links)
  const text = doc.body?.textContent || ''
  for (const value of text.match(/ed2k:\/\/\|file\|[^|]+\|\d+\|[a-f0-9]{32}\|(?:[^|/]+\|)*\//gi) || []) {
    links.ed2k.add(value)
  }
  const content = doc.querySelector('.t_f, #postmessage, .pcb, .message')?.textContent || text
  for (const value of content.match(/magnet:\?xt=urn:btih:[a-z0-9]{32,40}(?:&[^\s<>"']+)?/gi) || []) {
    links.magnet.add(value)
  }
  addBlockCodeLinks(doc, links)
  addMagnetHashes(content, links.magnet)
  return { ed2k: [...links.ed2k], magnet: [...links.magnet], xunlei: [...links.xunlei], baidu: [...links.baidu] }
}

export const hasLinks = (links: Links) => Object.values(links).some(list => list.length > 0)

function isPreviewImage(source: string, width: string) {
  // Keep the legacy width check for hexadecimal attributes as well as decimal ones.
  const radix = /^\s*[+-]?0x/i.test(width) ? 16 : 10
  return source.length > 0 && !/^(data:|javascript:)/i.test(source) && !source.includes('static')
    && parseInt(width, radix) !== 430 && !(source.toLowerCase().endsWith('.png') && /7pzzv\.us|iili\.io/.test(source))
}

function extractImages(doc: Document, message: HTMLElement | null, pageUrl: string): string[] {
  const images = new Set<string>()
  const root = message || doc
  const selector = message ? 'img:not(.smilie):not([smilieid])' : 'img.zoom[file]'
  for (const image of root.querySelectorAll<HTMLImageElement>(selector)) {
    const source = image.getAttribute('file') || image.getAttribute('data-original') || image.getAttribute('src') || ''
    if (!isPreviewImage(source, image.getAttribute('width') || '0')) continue
    try {
      images.add(new URL(source, pageUrl).href)
    } catch {
      continue
    }
  }
  return [...images]
}

function readAttachmentMetadata(doc: Document, anchor: HTMLAnchorElement) {
  const span = anchor.closest<HTMLElement>('span[id^="attach_"]')
  const tip = span && doc.getElementById(`${span.id}_menu`)
  const text = tip?.textContent || anchor.parentElement?.textContent || ''
  return {
    size: text.match(/\d+(?:\.\d+)?\s*(?:KB|MB|GB|Bytes|字节)/i)?.[0] || '',
    permission: text.match(/阅读权限[:：]\s*(\d+)/)?.[1] || '',
  }
}

function extractAttachments(doc: Document, scope: ParentNode, pageUrl: string): Attachment[] {
  const attachments: Attachment[] = []
  for (const anchor of scope.querySelectorAll<HTMLAnchorElement>('a[href*="mod=attachment"]')) {
    const name = anchor.textContent?.trim() || ''
    if (!/\.(txt|zip|rar|7z|gz|tar)$/i.test(name) || attachments.some(item => item.name === name)) continue
    const href = anchor.getAttribute('href')
    if (!href) continue
    const metadata = readAttachmentMetadata(doc, anchor)
    attachments.push({ name, url: new URL(href, pageUrl).href, ...metadata })
  }
  return attachments
}

function extractPostLinks(doc: Document, message: HTMLElement | null): Links {
  if (!message) return extractLinks(doc)
  // Restrict link extraction to the first post, excluding replies and page adverts.
  const first = document.implementation.createHTMLDocument('')
  first.body.append(message.cloneNode(true))
  return extractLinks(first)
}

function extractForumId(doc: Document, pageUrl: string): string | undefined {
  const href = doc.querySelector('a.back_btn[href*="mod=forumdisplay"]')?.getAttribute('href')
  const fid = href && new URL(href, pageUrl).searchParams.get('fid')
  return fid && /^\d+$/.test(fid) ? fid : undefined
}

function isPreviewHidden(doc: Document, message: HTMLElement | null): boolean {
  const bodyText = (message || doc.querySelector('.t_f, .pcb') || doc.body)?.textContent || ''
  return /该主题需要回复才能浏览|回复可见|权限不足|您无权访问|积分不足|购买主题|付费内容|需要权限/.test(bodyText)
    || doc.querySelector('.locked,.permission-denied,.reply-to-view') !== null
}

export function extractPreview(doc: Document, pageUrl: string): Preview {
  const message = doc.querySelector<HTMLElement>('.message')
  const images = extractImages(doc, message, pageUrl)
  const attachments = extractAttachments(doc, message?.parentElement || doc, pageUrl)
  const result: Preview = { images, links: extractPostLinks(doc, message), attachments }
  const forumId = message ? extractForumId(doc, pageUrl) : undefined
  if (forumId) result.forumId = forumId
  if (isPreviewHidden(doc, message)) result.hidden = true
  return result
}
