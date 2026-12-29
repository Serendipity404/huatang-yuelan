import { requestArrayBuffer } from './fetch.ts'
export function decodeText(buffer: ArrayBuffer) { try { return new TextDecoder('utf-8', {fatal:true}).decode(buffer) } catch { return new TextDecoder('gbk').decode(buffer) } }
export function redirectFromHtml(text: string, url: string): string | null { if (!/^\s*<!doctype html|<html/i.test(text)) return null; const doc = new DOMParser().parseFromString(text, 'text/html'); const link = doc.getElementById('succeedmessage_href')?.getAttribute('href'); const script = text.match(/(?:window\.|^)\s*location(?:\.href)?\s*=\s*['"]([^'"]+)['"]/m)?.[1]; const meta = doc.querySelector<HTMLMetaElement>('meta[http-equiv="refresh" i]')?.content.match(/url\s*=\s*['"]?([^'"]+)/i)?.[1]; const target = link || script || meta; if (!target) return null; try { const absolute = new URL(target, url); return /^https?:$/.test(absolute.protocol) ? absolute.href : null } catch { return null } }
export function htmlError(text: string): string { const doc = new DOMParser().parseFromString(text, 'text/html'); return doc.querySelector('#messagetext p,.alert_info p,.alert_error p,.alert_right p')?.textContent?.trim() || doc.title?.split('-')[0]?.trim() || '下载链接返回了网页而非文件，可能需要登录或权限不足。' }
export async function downloadText(url: string, onRedirect?: () => void): Promise<string> { let text = decodeText(await requestArrayBuffer(url)); if (/^\s*<!doctype html|<html/i.test(text)) { const redirect = redirectFromHtml(text, url); if (!redirect) throw new Error(htmlError(text)); onRedirect?.(); text = decodeText(await requestArrayBuffer(redirect)); if (/^\s*<!doctype html|<html/i.test(text)) throw new Error(htmlError(text)) } return text }
export interface TextLine { parts: { value: string; href?: string; kind?: 'ed2k' | 'magnet' }[] }
const pattern = /(ed2k:\/\/\|file\|[^|]+\|\d+\|[a-f0-9]{32}\|(?:[^\s]*)?|magnet:\?xt=urn:btih:[a-z0-9]{32,40}(?:&[^\s<>"']+)?|https?:\/\/[^\s<>"'\u3000]+)/gi
export function parseTextLines(content: string): TextLine[] {
  const normalized = content.replace(/<br\s*\/?>/gi, '\n').replace(/<li>|<div[^>]*>/gi, '\n').replace(/<\/div>|<\/li>|<\/ol>|<ol[^>]*>/gi, '').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/<[^>]+>/g, '')
  return normalized.split(/\r?\n/).filter(line => line.trim()).map(line => {
    const parts: TextLine['parts'] = []
    let cursor = 0
    for (const match of line.matchAll(pattern)) {
      if (match.index > cursor) parts.push({ value: line.slice(cursor, match.index) })
      const value = match[0]
      let kind: TextLine['parts'][number]['kind']
      if (value.startsWith('ed2k:')) kind = 'ed2k'
      else if (value.startsWith('magnet:')) kind = 'magnet'
      parts.push({ value, href: value, kind })
      cursor = match.index + value.length
    }
    if (cursor < line.length) parts.push({ value: line.slice(cursor) })
    return { parts }
  })
}
