import { getGear, keys } from './config'
import { withRequestTimeout } from './request-timeout'
export function proxyImageUrl(original: string): string | null { const proxy = localStorage.getItem(keys.proxy)?.trim(); if (!proxy || getGear() === 'off' || !isTargetImage(original)) return null; try { const url = new URL(proxy); if (!/^https?:$/.test(url.protocol)) return null; const gif = /\.gif(?:\?|$)/i.test(original); const params = new URLSearchParams({ url: original.replace(/^https?:\/\//i, ''), w: gif ? '320' : '400', q: gif ? '50' : '60', output: 'webp' }); if (gif) params.set('n', '-1'); url.search = params.toString(); return url.href } catch { return null } }
export function isTargetImage(url: string) { return !/\/static\/|icon|avatar/i.test(url) && (/ymawv\.la|wmaiv\.la|iili\.io|7pzzv\.us/i.test(url) || /\.gif(?:\?|$)/i.test(url)) }
export function loadImage(img: HTMLImageElement, original: string, priority = false): Promise<void> { if (priority) img.setAttribute('fetchpriority', 'high'); const proxy = proxyImageUrl(original); return new Promise((resolve, reject) => { let timer: ReturnType<typeof setTimeout> | undefined; const cleanup = () => { if (timer) clearTimeout(timer); img.onload = null; img.onerror = null }; const direct = () => { if (timer) clearTimeout(timer); img.src = ''; img.onerror = () => { cleanup(); reject(new Error('图片加载失败')) }; img.onload = () => { cleanup(); resolve() }; img.src = original }; img.decoding = 'async'; img.onload = () => { cleanup(); resolve() }; img.onerror = () => { if (proxy) direct(); else { cleanup(); reject(new Error('图片加载失败')) } }; if (proxy) timer = setTimeout(direct, 10000); img.src = proxy || original }) }
export async function testProxy(proxy: string): Promise<boolean> {
  try {
    const url = new URL(proxy)
    url.search = new URLSearchParams({
      url: 'www.google.com/images/branding/googlelogo/1x/googlelogo_color_272x92dp.png',
      w: '50', q: '50', output: 'webp',
    }).toString()
    return await withRequestTimeout(5000, async signal => {
      const response = await fetch(url, { method: 'HEAD', signal })
      return response.ok
    })
  } catch { return false }
}
