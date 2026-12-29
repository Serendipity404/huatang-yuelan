import { GM_xmlhttpRequest } from '$'
import { getSettings } from './config'
import { PreviewCache, TaskQueue } from './cache'
import { extractPreview, type Preview } from './extract'
import { withRequestTimeout } from './request-timeout'

const cache = new PreviewCache<Preview>()
export const previewQueue = new TaskQueue(getSettings().concurrencyLimit)
export function fetchText(url: string, timeout = getSettings().networkTimeout): Promise<string> {
  return withRequestTimeout(timeout, async signal => {
    const response = await fetch(url, { credentials: 'include', signal })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response.text()
  })
}
export async function withRetry<T>(operation: () => Promise<T>, retries = getSettings().maxRetries): Promise<T> { let error: unknown; for (let n = 0; n <= retries; n++) { try { return await operation() } catch (e) { error = e; if (n < retries) await new Promise(resolve => setTimeout(resolve, 1000 * 2 ** n)) } } throw error }
export async function getPreview(url: string, priority: 'normal' | 'high' = 'normal'): Promise<Preview> { const cached = getSettings().cacheEnabled ? cache.get(url) : undefined; if (cached) return cached; const html = await withRetry(() => fetchText(url)); const preview = extractPreview(new DOMParser().parseFromString(html, 'text/html'), url); if (getSettings().cacheEnabled) cache.set(url, preview, priority); return preview }
export function requestArrayBuffer(url: string): Promise<ArrayBuffer> { return new Promise((resolve, reject) => { if (typeof GM_xmlhttpRequest !== 'undefined') { GM_xmlhttpRequest({ method: 'GET', url, responseType: 'arraybuffer', timeout: 15000, onload: response => response.status >= 200 && response.status < 300 ? resolve(response.response as ArrayBuffer) : reject(new Error(`HTTP ${response.status}`)), onerror: () => reject(new Error('网络请求失败')), ontimeout: () => reject(new Error('请求超时')) }); return } fetch(url, { credentials: 'include' }).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer() }).then(resolve, reject) }) }
