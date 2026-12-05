import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PreviewCache, TaskQueue } from '../src/services/cache'
import { extractPreview, hasLinks } from '../src/services/extract'
import { getSettings, keys, setGear, setProxy } from '../src/services/config'
import { proxyImageUrl } from '../src/services/image'
import { withRetry } from '../src/services/fetch'

beforeEach(() => localStorage.clear())
describe('Discuz 预览解析', () => {
  it('提取预览图、网盘提取码、附件元信息并去重', () => { const doc = new DOMParser().parseFromString(`<body><img class="zoom" file="/a.jpg"><img class="zoom" file="/static/no.jpg"><a href="https://pan.baidu.com/s/abc">网盘</a> 提取码: ab12 <span id="attach_3"><a href="forum.php?mod=attachment&aid=3">name.txt</a></span><div id="attach_3_menu">阅读权限: 30 (2.5 MB)</div></body>`, 'text/html'); const result = extractPreview(doc, 'https://sehuatang.org/thread-1-1-1.html'); expect(result.images).toEqual(['https://sehuatang.org/a.jpg']); expect(result.links.baidu[0]).toBe('https://pan.baidu.com/s/abc?pwd=ab12'); expect(result.attachments[0]).toMatchObject({name:'name.txt', permission:'30', size:'2.5 MB'}); expect(hasLinks(result.links)).toBe(true) })
  it('解析 ed2k、磁链、code block hash', () => { const hash = 'a'.repeat(40); const doc = new DOMParser().parseFromString(`<body><div class="t_f">ed2k://|file|foo|123|${'b'.repeat(32)}|/</div><div class="blockcode">${hash}</div></body>`, 'text/html'); const links = extractPreview(doc, location.href).links; expect(links.ed2k).toHaveLength(1); expect(links.magnet).toContain(`magnet:?xt=urn:btih:${hash}`) })
})
it('旧版存储键及代理图片参数保持兼容', () => { expect(getSettings().maxPreviewImages).toBe(4); setProxy('https://proxy.example/path'); setGear('speed'); const result = new URL(proxyImageUrl('https://iili.io/a.gif')!); expect(result.searchParams.get('n')).toBe('-1'); expect(result.searchParams.get('w')).toBe('320'); expect(localStorage.getItem(keys.proxy)).toBe('https://proxy.example/path/') })
it('缓存优先清除普通条目且正确过期', () => { const cache = new PreviewCache<number>(); localStorage.setItem('SHT_PREVIEW_CONFIG', JSON.stringify({cacheSize:2,cacheTTL:1})); cache.set('a',1,'high'); cache.set('b',2); cache.set('c',3); expect(cache.get('a')).toBe(1); expect(cache.get('b')).toBeUndefined(); expect(cache.get('c')).toBe(3) })
it('并发队列限制活跃任务数', async () => { const q = new TaskQueue(1); let active = 0, maximum = 0; const jobs = [1,2,3].map(i => q.add(async () => { maximum = Math.max(maximum, ++active); await new Promise(r => setTimeout(r, 1)); active--; return i })); expect(await Promise.all(jobs)).toEqual([1,2,3]); expect(maximum).toBe(1) })
it('网络异常重试次数有上限', async () => { const fn = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue('ok'); expect(await withRetry(fn,1)).toBe('ok'); expect(fn).toHaveBeenCalledTimes(2) })
