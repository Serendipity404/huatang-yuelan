import { requireFixture } from './require-fixture.ts'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createApp, nextTick } from 'vue'
import Lightbox from '../src/components/Lightbox.vue'
import { extractPreview } from '../src/services/extract'
import { isMobile, nextPage, pageUrl, readPage } from '../src/features/layout'
import { initNormal, processNormalRows } from '../src/features/normal'
import { applyStickyLayout, processSearchCards } from '../src/features/search'
import { addKeywords, clearKeywords } from '../src/features/keyword'
import { decorateRead, isRead } from '../src/features/read'
import { initPageState, setCurrentPage } from '../src/features/state'
import { MobilePager } from '../src/features/mobile-pager'
import { keys } from '../src/services/config'
import { fetchText, getPreview } from '../src/services/fetch'
vi.mock('../src/services/fetch', () => ({
  fetchText: vi.fn(),
  getPreview: vi.fn(),
  previewQueue: { add: (fn: () => Promise<unknown>) => fn() },
}))
vi.mock('../src/services/image', () => ({ loadImage: async () => {} }))
const empty = { images: [], links: { ed2k: [], magnet: [], xunlei: [], baidu: [] }, attachments: [] }
const card = (id: number) => `<div class="n5_htmk"><div class="n5_htnrys"><p class="n5_htnrbt"><a href="forum.php?mod=viewthread&tid=${id}&mobile=2">普通主题 ${id}</a></p><div class="n5_htnrtp"><img src="native.jpg"></div></div></div>`
const pager = (page: number, next = true) => `<div class="page"><a class="grey" href="javascript:;">上一页</a><a><select id="dumppage"><option selected value="${page}">第${page}页</option></select></a>${next ? `<a href="forum.php?mod=forumdisplay&fid=36&orderby=dateline&page=${page + 1}">下一页</a>` : ''}</div>`
const normal = (ids = [901], page = 1, next = true) => `<div class="n5_tbys"><span class="dqym">测试板块</span></div><div class="n5_zdtys"><div class="orderby"></div><ul><li>置顶</li></ul></div><div class="threadlist n5-ztlb">${ids.map(card).join('')}</div>${pager(page, next)}`
beforeEach(() => {
  history.replaceState(null, '', '/forum.php?mod=forumdisplay&fid=36&orderby=dateline&mobile=2')
  localStorage.clear(); document.body.className = ''; document.body.innerHTML = normal()
  vi.mocked(getPreview).mockReset().mockResolvedValue(empty)
  vi.mocked(fetchText).mockReset()
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers() })
it('识别真实手机版结构及页码，翻页和跳页保留手机版与筛选参数', () => {
  expect(isMobile()).toBe(true)
  expect(readPage()).toBe(1)
  expect(new URL(nextPage()).searchParams.get('mobile')).toBe('2')
  const target = new URL(pageUrl(8))
  expect(target.searchParams.get('page')).toBe('8')
  expect(target.searchParams.get('orderby')).toBe('dateline')
  expect(target.searchParams.get('mobile')).toBe('2')
  document.body.innerHTML = normal([901], 2, false)
  expect(nextPage()).toBe('')
})
it('首帖只提取正文原图、磁链和附件，忽略回复、头像及重复图片', () => {
  const hash = 'a'.repeat(40)
  const doc = new DOMParser().parseFromString(`<a class="back_btn" href="forum.php?mod=forumdisplay&fid=36&mobile=2">返回</a><div><img src="avatar.jpg"><div class="message"><img id="aimg_1" src="/one.jpg"><img id="aimg_2" data-original="/one.jpg" src="data:image/png;base64,AA"><img id="aimg_3" file="/two.jpg"><img src="static/smiley.gif"><div class="blockcode">magnet:?xt=urn:btih:${hash}</div></div><a href="forum.php?mod=attachment&aid=1&mobile=2">小说.txt</a></div><div><div class="message"><img id="aimg_4" src="/reply.jpg"><a href="https://pan.baidu.com/s/reply">回复链接</a></div></div>`, 'text/html')
  const result = extractPreview(doc, 'https://sehuatang.org/forum.php')
  expect(result.images).toEqual(['https://sehuatang.org/one.jpg', 'https://sehuatang.org/two.jpg'])
  expect(result.forumId).toBe('36')
  expect(result.links.magnet).toEqual([`magnet:?xt=urn:btih:${hash}`])
  expect(result.links.baidu).toEqual([])
  expect(result.attachments[0].name).toBe('小说.txt')
})
it('原生卡片渲染预览且不重复插入，关键词隐藏和清空生效', async () => {
  vi.mocked(getPreview).mockResolvedValue({ ...empty, images: ['https://example.org/image.jpg'] })
  processNormalRows(); await vi.waitFor(() => expect(document.querySelectorAll('.sht-img-grid')).toHaveLength(1))
  processNormalRows()
  expect(document.querySelectorAll('.sht-mobile-preview')).toHaveLength(1)
  expect(document.querySelector('.n5_htnrtp')?.classList.contains('sht-special-hidden')).toBe(true)
  expect(document.querySelector('.n5_zdtys>ul')?.classList.contains('sht-special-hidden')).toBe(true)
  addKeywords('普通', '36')
  expect(document.querySelector('.n5_htmk')?.classList.contains('sht-keyword-hidden')).toBe(true)
  clearKeywords('36')
  expect(document.querySelector('.n5_htmk')?.classList.contains('sht-keyword-hidden')).toBe(false)
})
it('预览失败保留原生缩略图，重新处理可重试', async () => {
  vi.mocked(getPreview).mockRejectedValueOnce(new Error('offline'))
  processNormalRows()
  await vi.waitFor(() => expect(document.querySelector<HTMLElement>('.n5_htmk')?.dataset.shtPreviewReady).toBe(''))
  expect(document.querySelector('.n5_htnrtp')?.classList.contains('sht-special-hidden')).toBe(false)
  processNormalRows(); await vi.waitFor(() => expect(getPreview).toHaveBeenCalledTimes(2))
})
it('手机版操作栏及页码重复初始化只建立一次', () => {
  initNormal(); initNormal(); initPageState(); initPageState()
  expect(document.querySelectorAll('.sht-mobile-controls')).toHaveLength(1)
  expect(document.querySelectorAll('#page-number-display')).toHaveLength(1)
})
it('触屏 click 标记已读，独立按钮不导航并能取消已读', () => {
  const row = requireFixture(document.querySelector<HTMLElement>('.n5_htmk')), link = requireFixture(row.querySelector<HTMLAnchorElement>('a'))
  link.addEventListener('click', event => event.preventDefault())
  decorateRead(link, row); link.click()
  expect(isRead('901')).toBe(true)
  requireFixture(row.querySelector<HTMLButtonElement>('.sht-read-icon')).click()
  expect(isRead('901')).toBe(false)
  expect(row.classList.contains('sht-post-read')).toBe(false)
})
it('搜索使用自然滚动并从预览补全板块，应用板块关键词和过滤', async () => {
  history.replaceState(null, '', '/search.php?mod=forum&kw=测试&mobile=2')
  document.body.innerHTML = '<div class="n5_ssnrys"><ul><li><a href="forum.php?mod=viewthread&tid=903&mobile=2">普通搜索主题</a></li></ul></div>'
  vi.mocked(getPreview).mockResolvedValue({ ...empty, forumId: '36' })
  addKeywords('普通', '36')
  applyStickyLayout(); await processSearchCards()
  const row = requireFixture(document.querySelector<HTMLElement>('li'))
  expect(document.querySelector('#sticky-scroll-container')).toBeNull()
  expect(row.dataset.shtForumId).toBe('36')
  expect(row.classList.contains('sht-keyword-hidden')).toBe(true)
  localStorage.setItem(keys.filteredForums, '["36"]')
  await processSearchCards()
  expect(document.querySelector('li')).toBeNull()
})
it('页码支持点击提交和取消，无效页码不导航', () => {
  const assign = vi.fn(), url = new URL(location.href)
  vi.stubGlobal('location', { href: url.href, pathname: url.pathname, search: url.search, assign })
  initPageState(); setCurrentPage(5)
  const button = requireFixture(document.querySelector<HTMLButtonElement>('#page-number-display>button'))
  expect(button.textContent).toContain('5')
  button.click()
  const form = requireFixture(document.querySelector<HTMLFormElement>('#page-number-display form')), input = requireFixture(form.querySelector('input'))
  input.value = '0'; form.dispatchEvent(new Event('submit', { cancelable: true }))
  expect(input.getAttribute('aria-invalid')).toBe('true'); expect(assign).not.toHaveBeenCalled()
  input.value = '8'; form.dispatchEvent(new Event('submit', { cancelable: true }))
  expect(new URL(assign.mock.calls[0][0]).searchParams.get('mobile')).toBe('2')
  expect(new URL(assign.mock.calls[0][0]).searchParams.get('page')).toBe('8')
  requireFixture(form.querySelector<HTMLButtonElement>('button[type=button]')).click()
  expect(form.hidden).toBe(true)
})
it('翻页按主题 ID 去重，更新页码，在末页停止请求', async () => {
  vi.useFakeTimers()
  document.body.innerHTML = normal(Array.from({ length: 10 }, (_, i) => i + 1000))
  vi.mocked(fetchText).mockResolvedValue(normal([1000, 1010], 2, false))
  const process = vi.fn(), p = new MobilePager(false, process)
  p.enable(); await p.loadNext()
  expect(document.querySelectorAll('.n5_htnrbt')).toHaveLength(11)
  expect(readPage()).toBe(2)
  expect(process).toHaveBeenCalledOnce()
  await p.loadNext(); expect(fetchText).toHaveBeenCalledOnce()
  expect(document.querySelector('.sht-mobile-load')?.textContent).toBe('已加载全部内容')
  p.disable()
})
it('网络失败提供点击重试，重复搜索结果不追加', async () => {
  vi.useFakeTimers(); vi.spyOn(console, 'warn').mockImplementation(() => {})
  history.replaceState(null, '', '/search.php?mod=forum&kw=测试&mobile=2')
  const list = (ids: number[]) => `<div class="n5_ssnrys"><ul>${ids.map(id => `<li><a href="forum.php?mod=viewthread&tid=${id}&mobile=2">主题</a></li>`).join('')}</ul></div>`
  document.body.innerHTML = list(Array.from({ length: 10 }, (_, i) => i + 1000)) + '<div class="pg"><strong>1</strong><a class="nxt" href="search.php?kw=测试&page=2&mobile=2">下一页</a></div>'
  vi.mocked(fetchText).mockRejectedValueOnce(new Error('offline')).mockResolvedValue(list([1000, 1010]) + '<div class="pg"><strong>2</strong></div>')
  const p = new MobilePager(true, vi.fn())
  p.enable(); await p.loadNext()
  const retry = requireFixture(document.querySelector<HTMLButtonElement>('.sht-mobile-load'))
  expect(retry.textContent).toContain('点击重试'); expect(retry.hidden).toBe(false)
  retry.click(); await vi.waitFor(() => expect(document.querySelectorAll('.n5_ssnrys li')).toHaveLength(11))
  expect(fetchText).toHaveBeenCalledTimes(2); p.disable()
})
it('灯箱单指横滑切图，多指手势不切换，关闭恢复滚动', async () => {
  const mount = document.createElement('div'); document.body.append(mount)
  document.body.style.overflow = 'auto'
  const close = vi.fn(), app = createApp(Lightbox, { images: ['one.jpg', 'two.jpg'], initialIndex: 0, onClose: close })
  app.mount(mount)
  const box = requireFixture(mount.querySelector('.sht-lightbox'))
  const touch = (type: string, touches: { clientX: number; clientY: number }[]) => {
    const event = new Event(type)
    Object.defineProperties(event, { touches: { value: type === 'touchend' ? [] : touches }, changedTouches: { value: touches } })
    box.dispatchEvent(event)
  }
  touch('touchstart', [{clientX:200,clientY:100}]); touch('touchend', [{clientX:60,clientY:105}]); await nextTick()
  expect(box.querySelector('img')?.getAttribute('src')).toBe('two.jpg')
  touch('touchstart', [{clientX:200,clientY:100}]); touch('touchmove', [{clientX:100,clientY:100},{clientX:150,clientY:100}]); touch('touchend', [{clientX:50,clientY:100}]); await nextTick()
  expect(box.querySelector('img')?.getAttribute('src')).toBe('two.jpg')
  expect(document.body.style.overflow).toBe('hidden')
  app.unmount(); expect(document.body.style.overflow).toBe('auto')
})
it('全部帖子被关键词过滤时最多连续补十页，仍可点击继续加载', async () => {
  vi.useFakeTimers()
  document.body.innerHTML = normal([])
  vi.mocked(fetchText).mockImplementation(async url => normal([2000 + Number(new URL(url).searchParams.get('page'))], Number(new URL(url).searchParams.get('page'))))
  const p = new MobilePager(false, root => {
    for (const row of root.querySelectorAll('.n5_htmk')) row.classList.add('sht-keyword-hidden')
  })
  p.enable()
  await vi.runAllTimersAsync()
  expect(fetchText).toHaveBeenCalledTimes(10)
  const more = requireFixture(document.querySelector<HTMLButtonElement>('.sht-mobile-load'))
  expect(more.hidden).toBe(false); expect(more.disabled).toBe(false)
  p.disable()
})
it('替换分页后原生页码选择器仍能跳页并保留 mobile=2', () => {
  const assign = vi.fn(), url = new URL(location.href)
  vi.stubGlobal('location', { href: url.href, pathname: url.pathname, search: url.search, assign })
  initPageState()
  requireFixture(document.querySelector('.page')).outerHTML = pager(7)
  requireFixture(document.querySelector<HTMLSelectElement>('#dumppage')).dispatchEvent(new Event('change', { bubbles: true }))
  expect(new URL(assign.mock.calls[0][0]).searchParams.get('page')).toBe('7')
  expect(new URL(assign.mock.calls[0][0]).searchParams.get('mobile')).toBe('2')
})
it('矮横屏将页码放进操作栏，恢复竖屏后浮动显示，编辑值不丢失', () => {
  const controls = document.createElement('div')
  controls.className = 'sht-mobile-controls'
  controls.innerHTML = '<span class="keyword-filter-container"></span>'
  document.body.append(controls)
  vi.stubGlobal('innerHeight', 286)
  initPageState()
  const display = requireFixture(document.getElementById('page-number-display'))
  expect(display.parentElement).toBe(controls)
  requireFixture(display.querySelector<HTMLButtonElement>('button')).click()
  const input = requireFixture(display.querySelector('input'))
  input.value = '12'
  vi.stubGlobal('innerHeight', 770)
  window.dispatchEvent(new Event('resize'))
  expect(display.parentElement).toBe(document.body)
  expect(input.value).toBe('12')
})
