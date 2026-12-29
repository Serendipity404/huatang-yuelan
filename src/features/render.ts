import { loadImage } from '../services/image.ts'
import { getSettings } from '../services/config.ts'
import { hasLinks, type Attachment, type Links, type Preview } from '../services/extract.ts'
const allLinks = (links: Links) => [...links.ed2k, ...links.magnet, ...links.xunlei, ...links.baidu]
export function hasPreview(preview: Preview) { return (getSettings().imagePreviewEnabled && preview.images.length > 0) || hasLinks(preview.links) || preview.attachments.length > 0 }
function button(text: string, handler: (event: MouseEvent) => void): HTMLButtonElement { const el = document.createElement('button'); el.type = 'button'; el.textContent = text; el.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); handler(event) }); return el }
function renderImages(parent: HTMLElement, images: string[]) {
  const settings = getSettings()
  if (!settings.imagePreviewEnabled) return
  const limited = images.slice(0, settings.maxPreviewImages)
  if (!limited.length) return

  const grid = document.createElement('div')
  grid.className = 'sht-img-grid'
  for (const [index, url] of limited.entries()) {
    const item = document.createElement('div')
    item.className = `sht-img-item sht-img-loading${limited.length === 1 ? ' sht-img-item-single' : ''}`
    item.style.setProperty('--sht-img-width', `calc((100% - ${(limited.length - 1) * 8}px) / ${limited.length})`)

    const img = document.createElement('img')
    img.className = 'sht-img'
    img.alt = '预览图'
    img.setAttribute('fetchpriority', 'high')
    item.append(img)
    item.addEventListener('click', event => {
      event.preventDefault()
      event.stopPropagation()
      window.dispatchEvent(new CustomEvent('sht:lightbox', { detail: { images: limited, index } }))
    })
    grid.append(item)

    void loadImage(img, url).then(() => {
      item.classList.remove('sht-img-loading')
      item.classList.add('sht-img-loaded')
    }).catch(() => {
      item.classList.remove('sht-img-loading')
      item.classList.add('sht-img-error')
    })
  }
  parent.append(grid)
}
function renderAttachments(parent: HTMLElement, attachments: Attachment[]) { if (!attachments.length) return; const box = document.createElement('div'); box.className = 'sht-attachments'; attachments.forEach((attachment, index) => { const a = document.createElement('a'); a.className = 'sht-attachment-link'; a.href = attachment.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = `${attachment.name}${attachment.permission ? ` [权限:${attachment.permission}]` : ''}${attachment.size ? ` (${attachment.size})` : ''}`; if (/\.txt$/i.test(attachment.name)) a.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); window.dispatchEvent(new CustomEvent('sht:text', { detail: attachment })) }); if (index >= 3) a.hidden = true; box.append(a) }); if (attachments.length > 3) { let expanded = false; box.append(button(`显示剩余 ${attachments.length - 3} 个附件`, e => { expanded = !expanded; box.querySelectorAll<HTMLAnchorElement>('a[hidden],a.sht-extra').forEach(a => { a.hidden = !expanded; a.classList.add('sht-extra') }); (e.currentTarget as HTMLButtonElement).textContent = expanded ? '收起附件' : `显示剩余 ${attachments.length - 3} 个附件` })) } parent.append(box) }
function renderLinks(parent: HTMLElement, links: Links) { const items = allLinks(links); if (!items.length) return; const box = document.createElement('div'); box.className = 'sht-links'; items.forEach((link, index) => { const row = document.createElement('div'); row.className = 'sht-link-item'; if (index) row.hidden = true; if (/^https?:\/\/|^thunder:\/\//i.test(link)) { const a = document.createElement('a'); a.href = link; a.rel = 'noopener noreferrer'; a.target = '_blank'; a.textContent = link; row.append(a) } else { row.textContent = link; row.title = '点击复制链接'; row.addEventListener('click', e => { e.stopPropagation(); void navigator.clipboard.writeText(link).then(() => { row.textContent = '已复制'; setTimeout(() => row.textContent = link, 1000) }).catch(() => { row.textContent = `复制失败，请长按复制：${link}` }) }) } box.append(row) }); if (items.length > 1) { let expanded = false; box.append(button(`显示剩余 ${items.length - 1} 个链接`, e => { expanded = !expanded; box.querySelectorAll<HTMLElement>('.sht-link-item').forEach((row, index) => { row.hidden = index > 0 && !expanded }); (e.currentTarget as HTMLButtonElement).textContent = expanded ? '收起链接' : `显示剩余 ${items.length - 1} 个链接` })) } parent.append(box) }
export function renderPreview(parent: HTMLElement, preview: Preview) { renderImages(parent, preview.images); if (!hasLinks(preview.links)) renderAttachments(parent, preview.attachments); renderLinks(parent, preview.links) }
