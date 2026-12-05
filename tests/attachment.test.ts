import { beforeEach, expect, it } from 'vitest'
import { decodeText, htmlError, parseTextLines, redirectFromHtml } from '../src/services/attachment'
import { loadImage } from '../src/services/image'
import { keys, setGear, setProxy } from '../src/services/config'
beforeEach(() => localStorage.clear())
it('TXT 自动识别 UTF-8 与 GBK；解析重定向与 Discuz 错误页', () => { const utf = new TextEncoder().encode('中文').buffer; expect(decodeText(utf)).toBe('中文'); const gbk = Uint8Array.from([0xd6,0xd0,0xce,0xc4]).buffer; expect(decodeText(gbk)).toBe('中文'); expect(redirectFromHtml('<html><a id="succeedmessage_href" href="/real.txt">下载</a></html>', 'https://sehuatang.org/forum.php')).toBe('https://sehuatang.org/real.txt'); expect(htmlError('<html><div id="messagetext"><p>权限不足</p></div></html>')).toBe('权限不足') })
it('TXT 安全地拆解链接且保留普通文本', () => { const lines = parseTextLines('前缀 https://example.org/a\nmagnet:?xt=urn:btih:'+'a'.repeat(40)); expect(lines).toHaveLength(2); expect(lines[0].parts[0].value).toBe('前缀 '); expect(lines[0].parts[1].href).toBe('https://example.org/a'); expect(lines[1].parts[0].kind).toBe('magnet') })
it('图片代理失败退回原地址', async () => { setProxy('https://proxy.example'); setGear('speed'); expect(localStorage.getItem(keys.enabled)).toBe('true'); const img = document.createElement('img'); const promise = loadImage(img, 'https://iili.io/p.png'); expect(img.src).toContain('proxy.example'); img.onerror?.(new Event('error')); expect(img.src).toBe('https://iili.io/p.png'); img.onload?.(new Event('load')); await expect(promise).resolves.toBeUndefined() })
