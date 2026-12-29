import { requireFixture } from './require-fixture.ts'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createApp, nextTick } from 'vue'
import SettingsPanel from '../src/components/SettingsPanel.vue'
import { getSettings, saveSettings } from '../src/services/config'
import { loadImage } from '../src/services/image'
import { getPreview } from '../src/services/fetch'
import { hasPreview, renderPreview } from '../src/features/render'
import { processNormalRows } from '../src/features/normal'
import { initSearch, processSearchCards } from '../src/features/search'
vi.mock('../src/services/image', () => ({ loadImage: vi.fn().mockResolvedValue(undefined), testProxy: vi.fn() }))
vi.mock('../src/services/fetch', () => ({ getPreview: vi.fn(), fetchText: vi.fn(), previewQueue: { add: (fn: () => Promise<unknown>) => fn() } }))
const preview = { images: ['https://example.org/preview.jpg'], links: { ed2k: [], magnet: [], xunlei: [], baidu: [] }, attachments: [] }
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); vi.clearAllMocks()
  history.replaceState(null, '', '/forum.php?mod=forumdisplay&fid=36&orderby=dateline')
  document.body.innerHTML = ''
  vi.mocked(getPreview).mockResolvedValue(preview)
})
afterEach(() => vi.unstubAllGlobals())
it('旧设置默认开启，开关持久保存且保留图片张数', () => {
  localStorage.setItem('SHT_PREVIEW_CONFIG', JSON.stringify({ maxPreviewImages: 5 }))
  expect(getSettings().imagePreviewEnabled).toBe(true)
  saveSettings({ imagePreviewEnabled: false })
  expect(getSettings()).toMatchObject({ imagePreviewEnabled: false, maxPreviewImages: 5 })
  saveSettings({ imagePreviewEnabled: true })
  expect(getSettings().maxPreviewImages).toBe(5)
})
it('关闭时不加载图片，仍显示链接或附件，重新开启恢复加载', () => {
  const parent = document.createElement('div')
  saveSettings({ imagePreviewEnabled: false })
  expect(hasPreview(preview)).toBe(false)
  renderPreview(parent, { ...preview, links: { ...preview.links, magnet: ['magnet:?xt=urn:btih:test'] } })
  expect(parent.querySelector('.sht-links')).toBeTruthy()
  parent.replaceChildren()
  renderPreview(parent, { ...preview, attachments: [{ name: 'file.txt', url: '/attachment', size: '', permission: '' }] })
  expect(parent.querySelector('.sht-attachment-link')?.textContent).toContain('file.txt')
  expect(parent.querySelector('img')).toBeNull()
  expect(loadImage).not.toHaveBeenCalled()
  saveSettings({ imagePreviewEnabled: true })
  renderPreview(parent, preview)
  expect(parent.querySelector('.sht-img-grid')).toBeTruthy()
  expect(loadImage).toHaveBeenCalledOnce()
})
it.each([false, true])('关闭后普通列表无空白预览，追加帖子同样生效，手机版=%s', async mobile => {
  if (mobile) history.replaceState(null, '', '/forum.php?mod=forumdisplay&fid=36&mobile=2')
  saveSettings({ imagePreviewEnabled: false })
  const row = (id: number) => mobile
    ? `<div class="n5_htmk"><div class="n5_htnrys"><p class="n5_htnrbt"><a href="/thread-${id}-1-1.html">主题</a></p><div class="n5_htnrtp"><img src="native.jpg"></div></div></div>`
    : `<tbody id="normalthread_${id}"><tr><th><a class="s xst" href="/thread-${id}-1-1.html">主题</a></th></tr></tbody>`
  document.body.innerHTML = mobile ? `<div class="threadlist n5-ztlb">${row(1)}</div>` : `<table id="threadlisttableid">${row(1)}</table>`
  processNormalRows()
  await vi.waitFor(() => expect(getPreview).toHaveBeenCalledTimes(1))
  requireFixture(document.querySelector('.threadlist, #threadlisttableid')).insertAdjacentHTML('beforeend', row(2))
  processNormalRows()
  await vi.waitFor(() => expect(getPreview).toHaveBeenCalledTimes(2))
  expect(document.querySelector('.imagePreviewRow,.sht-mobile-preview')).toBeNull()
  expect(document.querySelector('.n5_htnrtp.sht-special-hidden')).toBeNull()
  expect(loadImage).not.toHaveBeenCalled()
})
it.each([false, true])('关闭后搜索保留过滤和链接，不生成图片，手机版=%s', async mobile => {
  history.replaceState(null, '', `/search.php${mobile ? '?mobile=2' : ''}`)
  saveSettings({ imagePreviewEnabled: false })
  document.body.innerHTML = mobile
    ? '<div class="n5_ssnrys"><ul><li><a href="/thread-1-1-1.html">主题</a></li></ul></div>'
    : '<div id="threadlist"><ul><li class="pbw"><div class="xs3"><a href="/thread-1-1-1.html">主题</a></div></li></ul></div>'
  vi.mocked(getPreview).mockResolvedValue({ ...preview, links: { ...preview.links, baidu: ['https://pan.baidu.com/s/test'] }, forumId: '36' })
  await processSearchCards()
  expect(document.querySelector('.sht-links')).toBeTruthy()
  expect(document.querySelector('li')?.dataset.shtForumId).toBe('36')
  expect(loadImage).not.toHaveBeenCalled()
  localStorage.setItem('sht-filtered-forums', '["36"]')
  await processSearchCards()
  expect(document.querySelector('li')).toBeNull()
})
it('设置取消不保存，保存开关刷新生效且禁用张数选择', async () => {
  const mount = document.createElement('div'); document.body.append(mount)
  const reload = vi.fn(); vi.stubGlobal('location', { reload })
  const close = vi.fn(), app = createApp(SettingsPanel, { onClose: close }); app.mount(mount)
  try {
    const checkbox = requireFixture(mount.querySelector<HTMLInputElement>('#sht-image-preview'))
    expect(checkbox.checked).toBe(true)
    checkbox.click(); await nextTick()
    expect([...mount.querySelectorAll<HTMLInputElement>('input[type=radio]')].slice(0, 3).every(input => input.disabled)).toBe(true)
    requireFixture(mount.querySelector<HTMLButtonElement>('footer button:last-child')).click()
    expect(getSettings().imagePreviewEnabled).toBe(true)
    expect(reload).not.toHaveBeenCalled()
    requireFixture(mount.querySelector<HTMLButtonElement>('footer .sht-primary')).click()
    expect(getSettings().imagePreviewEnabled).toBe(false)
    expect(getSettings().maxPreviewImages).toBe(4)
    expect(reload).toHaveBeenCalledOnce()
  } finally { app.unmount() }
})
it('桌面搜索提供脚本设置入口', () => {
  history.replaceState(null, '', '/search.php')
  localStorage.setItem('searchPageInfiniteScroll', 'false')
  document.body.innerHTML = '<div id="ct"><div class="tl"><div class="sttl mbn">搜索</div><div id="threadlist"><ul></ul></div></div></div>'
  const open = vi.fn(); window.addEventListener('sht:settings', open)
  try {
    initSearch()
    const button = requireFixture([...document.querySelectorAll<HTMLButtonElement>('.sht-search-controls button')].find(button => button.textContent === '脚本设置'))
    expect(button).toBeTruthy(); button.click(); expect(open).toHaveBeenCalledOnce()
  } finally { window.removeEventListener('sht:settings', open) }
})
