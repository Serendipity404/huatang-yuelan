import { requireFixture } from './require-fixture.ts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PreviewCache, TaskQueue } from '../src/services/cache'
import { extractPreview, hasLinks } from '../src/services/extract'
import { getSettings, keys, setGear, setProxy } from '../src/services/config'
import { proxyImageUrl, testProxy } from '../src/services/image'
import { fetchText, withRetry } from '../src/services/fetch'

beforeEach(() => localStorage.clear())
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers() })
describe('Discuz 预览解析', () => {
  it('提取预览图、网盘提取码、附件元信息并去重', () => { const doc = new DOMParser().parseFromString(`<body><img class="zoom" file="/a.jpg"><img class="zoom" file="/static/no.jpg"><a href="https://pan.baidu.com/s/abc">网盘</a> 提取码: ab12 <span id="attach_3"><a href="forum.php?mod=attachment&aid=3">name.txt</a></span><div id="attach_3_menu">阅读权限: 30 (2.5 MB)</div></body>`, 'text/html'); const result = extractPreview(doc, 'https://sehuatang.org/thread-1-1-1.html'); expect(result.images).toEqual(['https://sehuatang.org/a.jpg']); expect(result.links.baidu[0]).toBe('https://pan.baidu.com/s/abc?pwd=ab12'); expect(result.attachments[0]).toMatchObject({name:'name.txt', permission:'30', size:'2.5 MB'}); expect(hasLinks(result.links)).toBe(true) })
  it('解析 ed2k、磁链、code block hash', () => { const hash = 'a'.repeat(40); const doc = new DOMParser().parseFromString(`<body><div class="t_f">ed2k://|file|foo|123|${'b'.repeat(32)}|/</div><div class="blockcode">${hash}</div></body>`, 'text/html'); const links = extractPreview(doc, location.href).links; expect(links.ed2k).toHaveLength(1); expect(links.magnet).toContain(`magnet:?xt=urn:btih:${hash}`) })
  it('keeps first-post links and images scoped while reading attachment metadata from the page', () => {
    const hash = 'a'.repeat(40)
    const doc = new DOMParser().parseFromString(`
      <a class="back_btn" href="forum.php?mod=forumdisplay&fid=27">返回</a>
      <section>
        <div class="message">
          <img data-original="/first.jpg" src="/placeholder.jpg">
          <img src="/first.jpg">
          <img src="/legacy-ad.jpg" width="0x1ae">
          <img src="/smilie.jpg" smilieid="42">
          <div class="blockcode">${hash}</div>
          回复可见
        </div>
        <span id="attach_3"><a href="forum.php?mod=attachment&aid=3">first.txt</a></span>
      </section>
      <div id="attach_3_menu">阅读权限: 30 (2.5 MB)</div>
      <div class="message">
        <img src="/reply.jpg">
        <a href="magnet:?xt=urn:btih:${'b'.repeat(40)}">回复链接</a>
      </div>
    `, 'text/html')
    const preview = extractPreview(doc, 'https://sehuatang.org/thread-1-1-1.html')
    expect(preview.images).toEqual(['https://sehuatang.org/first.jpg'])
    expect(preview.links.magnet).toEqual([`magnet:?xt=urn:btih:${hash}`])
    expect(preview.attachments).toEqual([{
      name: 'first.txt',
      url: 'https://sehuatang.org/forum.php?mod=attachment&aid=3',
      size: '2.5 MB',
      permission: '30',
    }])
    expect(preview.forumId).toBe('27')
    expect(preview.hidden).toBe(true)
  })
})
it('旧版存储键及代理图片参数保持兼容', () => { expect(getSettings().maxPreviewImages).toBe(4); setProxy('https://proxy.example/path'); setGear('speed'); const result = new URL(requireFixture(proxyImageUrl('https://iili.io/a.gif'))); expect(result.searchParams.get('n')).toBe('-1'); expect(result.searchParams.get('w')).toBe('320'); expect(localStorage.getItem(keys.proxy)).toBe('https://proxy.example/path/') })
it('缓存优先清除普通条目且正确过期', () => { const cache = new PreviewCache<number>(); localStorage.setItem('SHT_PREVIEW_CONFIG', JSON.stringify({cacheSize:2,cacheTTL:1})); cache.set('a',1,'high'); cache.set('b',2); cache.set('c',3); expect(cache.get('a')).toBe(1); expect(cache.get('b')).toBeUndefined(); expect(cache.get('c')).toBe(3) })
it('并发队列限制活跃任务数', async () => { const q = new TaskQueue(1); let active = 0, maximum = 0; const jobs = [1,2,3].map(i => q.add(async () => { maximum = Math.max(maximum, ++active); await new Promise(r => setTimeout(r, 1)); active--; return i })); expect(await Promise.all(jobs)).toEqual([1,2,3]); expect(maximum).toBe(1) })
it('网络异常重试次数有上限', async () => { const fn = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue('ok'); expect(await withRetry(fn,1)).toBe('ok'); expect(fn).toHaveBeenCalledTimes(2) })

function waitForAbort(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    signal.throwIfAborted()
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  })
}

it.each([false, true])('论坛请求的超时覆盖响应正文，使用回退计时器=%s', async fallback => {
  if (fallback) vi.stubGlobal('AbortSignal', {})
  const fetchMock = vi.fn((_url: string, { signal }: { signal: AbortSignal }) =>
    Promise.resolve({ ok: true, text: () => waitForAbort(signal) }),
  )
  vi.stubGlobal('fetch', fetchMock)
  await expect(fetchText('/forum.php', 10)).rejects.toMatchObject({ name: fallback ? 'AbortError' : 'TimeoutError' })
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/forum.php', expect.objectContaining({ credentials: 'include' }))
})

it('旧版超时配置仍可读取正文，完成后清除回退计时器', async () => {
  vi.useFakeTimers()
  localStorage.setItem('SHT_PREVIEW_CONFIG', JSON.stringify({ networkTimeout: '50' }))
  const nativeTimeout = vi.spyOn(AbortSignal, 'timeout')
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, text: async () => '<table></table>' })
  vi.stubGlobal('fetch', fetchMock)
  await expect(fetchText('/forum.php')).resolves.toBe('<table></table>')
  expect(nativeTimeout).not.toHaveBeenCalled()
  fetchMock.mockResolvedValueOnce({ ok: false, status: 503 })
  await expect(fetchText('/forum.php')).rejects.toThrow('HTTP 503')
  await vi.advanceTimersByTimeAsync(100)
  for (const [, { signal }] of fetchMock.mock.calls) expect(signal.aborted).toBe(false)
})

it('论坛请求正文超时后仍可重试成功', async () => {
  vi.stubGlobal('AbortSignal', {})
  vi.useFakeTimers()
  const fetchMock = vi.fn()
    .mockImplementationOnce((_url: string, { signal }: { signal: AbortSignal }) =>
      Promise.resolve({ ok: true, text: () => waitForAbort(signal) }),
    )
    .mockResolvedValueOnce({ ok: true, text: async () => 'ok' })
  vi.stubGlobal('fetch', fetchMock)
  const result = expect(withRetry(() => fetchText('/forum.php', 10), 1)).resolves.toBe('ok')
  await vi.advanceTimersByTimeAsync(1010)
  await result
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('代理测试保留 HEAD 请求及失败返回值，支持超时', async () => {
  const proxy = 'https://proxy.example/path'
  const fetchMock = vi.fn().mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false })
  vi.stubGlobal('fetch', fetchMock)
  await expect(testProxy(proxy)).resolves.toBe(true)
  await expect(testProxy(proxy)).resolves.toBe(false)
  expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'HEAD' })
  expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get('output')).toBe('webp')
  expect(fetchMock).toHaveBeenCalledTimes(2)

  vi.stubGlobal('AbortSignal', {})
  vi.useFakeTimers()
  fetchMock.mockImplementationOnce((_url: URL, { signal }: { signal: AbortSignal }) => waitForAbort(signal))
  const result = expect(testProxy(proxy)).resolves.toBe(false)
  await vi.advanceTimersByTimeAsync(5000)
  await result
})
