import { requireFixture } from './require-fixture.ts'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createApp } from 'vue'
import App from '../src/App.vue'
vi.mock('../src/services/fetch', () => ({ fetchText: vi.fn(), previewQueue: { add: (fn: () => Promise<unknown>) => fn() }, getPreview: async () => ({ images:[], links:{ed2k:[],magnet:[],xunlei:[],baidu:[]}, attachments:[] }) }))
import { processNormalRows } from '../src/features/normal'
import { addKeywords, clearKeywords, getKeywordLists, makeKeywordControl } from '../src/features/keyword'
import { isRead, toggleRead } from '../src/features/read'
import { saveSettings } from '../src/services/config'
import { fetchText } from '../src/services/fetch'
import { readFileSync } from 'node:fs'
const previewCss = readFileSync('src/styles/preview.css', 'utf8')
beforeEach(() => { history.replaceState(null, '', '/forum.php?mod=forumdisplay&fid=141&orderby=dateline'); localStorage.clear(); document.body.innerHTML = '<div id="nv"><ul></ul></div><div id="threadlist"><table id="threadlisttableid"><tbody id="stickthread_1"><tr><th><a class="s xst">公告</a></th></tr></tbody><tbody id="normalthread_2"><tr><td class="icn"><img src="icon.png"></td><th><a class="s xst" href="/forum.php?mod=viewthread&tid=2">普通标题</a></th></tr></tbody></table></div>'; sessionStorage.clear() })
afterEach(() => { vi.unstubAllGlobals(); document.body.className = '' })

const forumOrigin = 'https://sehuatang.org'
const forumPath = '/forum.php?mod=forumdisplay&fid=141'
const defaultSort = 'orderby=dateline&filter=author'

function mountForum(path: string, mobile: boolean) {
  const url = new URL(path, forumOrigin)
  const assign = vi.fn(), replace = vi.fn()
  vi.stubGlobal('location', { href: url.href, pathname: url.pathname, search: url.search, assign, replace })
  if (mobile) {
    document.body.innerHTML = '<div class="n5_tbys"></div><div class="threadlist n5-ztlb"><div class="n5_htmk"><div class="n5_htnrbt"><a href="/thread-2-1-1.html">普通标题</a></div></div></div>'
  }
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp(App)
  app.mount(root)
  return { app, assign, replace }
}

it.each([
  [forumPath, `${forumPath}&${defaultSort}`, false],
  ['/forum-141-3.html?mobile=2#threadlist', `${forumPath}&mobile=2&page=3&${defaultSort}#threadlist`, true],
  [`${forumPath}&page=2#threadlist`, `${forumPath}&page=2&${defaultSort}#threadlist`, false],
  [`${forumPath}&${defaultSort}`, null, false],
  [`${forumPath}&${defaultSort}&page=2`, null, false],
  [`${forumPath}&orderby=replies&page=2`, null, false],
  [`${forumPath}&orderby=replies&mobile=2&page=2`, null, true],
  [`${forumPath}&filter=heat`, null, false],
  [`${forumPath}&filter=heat&mobile=2`, null, true],
  [`${forumPath}&typeid=5`, null, false],
  [`${forumPath}&sortid=4`, null, false],
  ['/forum-141-3.html?orderby=dateline&ascdesc=asc#threadlist', null, false],
  [`${forumPath}&futureFilter=`, null, false],
  ['/search.php?mod=forumdisplay&fid=141', null, false],
] as const)('挂载版块时保留原生视图参数：%s', (path, target, mobile) => {
  const { app, assign, replace } = mountForum(path, mobile)
  try {
    expect(assign).not.toHaveBeenCalled()
    if (target) {
      expect(replace).toHaveBeenCalledOnce()
      const actual = new URL(replace.mock.calls[0][0])
      const expected = new URL(target, forumOrigin)
      actual.searchParams.sort()
      expected.searchParams.sort()
      expect(actual.href).toBe(expected.href)
      expect(document.querySelector('#page-number-display')).toBeNull()
    } else {
      expect(replace).not.toHaveBeenCalled()
      expect(document.querySelector('#page-number-display')).not.toBeNull()
      expect(document.querySelector(mobile ? '.sht-mobile-controls' : '.sht-nav-settings')).not.toBeNull()
      expect(document.querySelector('.sht-read-icon')).not.toBeNull()
    }
  } finally { app.unmount() }
})

it.each([
  [defaultSort, true],
  [`${defaultSort}&ascdesc=desc`, true],
  [`${defaultSort}&ascdesc=asc`, false],
  [`${defaultSort}&page=2`, false],
  ['filter=heat', false],
  ['orderby=replies', false],
] as const)('只在按发帖时间倒序的第一页自动标记最新帖：%s', (query, marked) => {
  saveSettings({ autoMarkFirstPost: true })
  const { app } = mountForum(`${forumPath}&${query}`, false)
  try { expect(isRead('2')).toBe(marked) }
  finally {
    if (isRead('2')) toggleRead('2')
    app.unmount()
  }
})

it('无缝翻页追加后关闭，跳到当前页并保留原生排序和筛选', async () => {
  const view = '/forum-141-2.html?orderby=replies&filter=reply#threadlist'
  const next = `${forumOrigin}/forum-141-3.html?orderby=replies&filter=reply`
  document.body.insertAdjacentHTML('beforeend', `<div class="pg"><strong>2</strong><a class="nxt" href="${next}">下一页</a></div>`)
  vi.mocked(fetchText).mockResolvedValueOnce('<table id="threadlisttableid"><tbody id="normalthread_3"><tr><th><a class="s xst" href="/thread-3-1-1.html">第三页主题</a></th></tr></tbody></table><div class="pg"><strong>3</strong></div>')
  const { app, assign } = mountForum(view, false)
  const toggle = requireFixture(document.querySelector<HTMLElement>('.sht-nav-toggle'))
  try {
    expect(assign).not.toHaveBeenCalled()
    toggle.click()
    toggle.click()
    expect(assign).not.toHaveBeenCalled()

    toggle.click()
    window.dispatchEvent(new Event('scroll'))
    await vi.waitFor(() => expect(document.querySelector('#normalthread_3')?.hasAttribute('data-sht-preview-ready')).toBe(true))
    expect(fetchText).toHaveBeenCalledExactlyOnceWith(next)
    toggle.click()
    expect(assign).toHaveBeenCalledExactlyOnceWith(`${next}#threadlist`)
  } finally {
    if (toggle.getAttribute('aria-pressed') === 'true') toggle.click()
    app.unmount()
  }
})

it('普通版块翻页失败时保留下一页并可滚动重试', async () => {
  const next = `${forumOrigin}${forumPath}&${defaultSort}&page=2`
  document.body.insertAdjacentHTML('beforeend', `<div class="pg"><strong>1</strong><a class="nxt" href="${next}">下一页</a></div>`)
  const error = new Error('network unavailable')
  vi.mocked(fetchText).mockClear()
    .mockRejectedValueOnce(error)
    .mockResolvedValueOnce('<table id="threadlisttableid"><tbody id="normalthread_3"><tr><th><a class="s xst" href="/thread-3-1-1.html">第二页主题</a></th></tr></tbody></table><div class="pg"><strong>2</strong></div>')
  const { app, assign } = mountForum(`${forumPath}&${defaultSort}`, false)
  const toggle = document.querySelector<HTMLButtonElement>('.sht-nav-toggle')
  try {
    toggle?.click()
    window.dispatchEvent(new Event('scroll'))
    const indicator = document.querySelector('.sht-loading-indicator')
    await vi.waitFor(() => expect(indicator?.textContent).toBe('加载失败，滚动以重试'))
    expect(indicator?.getAttribute('title')).toBe(error.message)
    expect(document.querySelector('.pg strong')?.textContent).toBe('1')

    window.dispatchEvent(new Event('scroll'))
    await vi.waitFor(() => expect(document.querySelector('#normalthread_3')?.getAttribute('data-sht-read-ready')).toBe('1'))
    expect(fetchText).toHaveBeenCalledTimes(2)
    expect(fetchText).toHaveBeenNthCalledWith(1, next)
    expect(fetchText).toHaveBeenNthCalledWith(2, next)
    expect(document.querySelector('.pg strong')?.textContent).toBe('2')
    expect(indicator?.textContent).toBe('已加载全部内容')
    expect(indicator?.hasAttribute('title')).toBe(false)
  } finally {
    if (toggle?.getAttribute('aria-pressed') === 'true') toggle.click()
    app.unmount()
  }
  expect(assign).toHaveBeenCalledExactlyOnceWith(next)
})

it('隐藏置顶并为普通帖建立已读控制', () => { processNormalRows(); expect(document.querySelector('#stickthread_1')?.classList.contains('sht-special-hidden')).toBe(true); expect(document.querySelectorAll('#normalthread_2 .sht-read-icon')).toHaveLength(1) })
it('板块专用关键词重新处理新增帖子，清空后复原', () => { processNormalRows(); addKeywords('普通','141'); expect(document.querySelector('#normalthread_2')?.classList.contains('sht-keyword-hidden')).toBe(true); const tbody = document.createElement('tbody'); tbody.id='normalthread_3'; tbody.innerHTML='<tr><th><a class="s xst" href="/thread-3-1-1.html">新的普通标题</a></th></tr>'; requireFixture(document.querySelector('table')).append(tbody); processNormalRows(); expect(tbody.classList.contains('sht-keyword-hidden')).toBe(true); clearKeywords('141'); expect(tbody.classList.contains('sht-keyword-hidden')).toBe(false) })
it('桌面脚本工具栏使用原生按钮并响应操作', async () => {
  const { app } = mountForum(`${forumPath}&${defaultSort}`, false)
  const toggle = requireFixture(document.querySelector<HTMLButtonElement>('button.sht-nav-toggle'))
  const settings = requireFixture(document.querySelector<HTMLButtonElement>('button.sht-nav-settings'))
  try {
    expect(toggle.type).toBe('button')
    expect(settings.type).toBe('button')
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    toggle.click()
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    expect(toggle.parentElement?.classList.contains('sht-nav-active')).toBe(true)
    expect(localStorage.getItem('normalPageInfiniteScroll')).toBe('true')
    settings.click()
    await vi.waitFor(() => expect(document.querySelector('[aria-label="脚本设置"]')).not.toBeNull())
  } finally { app.unmount() }
})

it.each([{ isComposing: true }, { keyCode: 229 }])('IME 候选确认不提交全站关键词：%j', composition => {
  const control = makeKeywordControl('navigation')
  document.body.append(control)
  const input = requireFixture(control.querySelector('input'))
  input.value = '普通'
  const enter = { key: 'Enter', bubbles: true, cancelable: true }
  input.dispatchEvent(new KeyboardEvent('keydown', { ...enter, ...composition }))
  expect(input.value).toBe('普通')
  expect(getKeywordLists().global).toEqual([])
  input.dispatchEvent(new KeyboardEvent('keydown', enter))
  expect(getKeywordLists().global).toEqual(['普通'])
})

it('导航栏关键词输入框不被站点隐藏，文字可见且按钮/回车添加生效', () => {
  const style = document.createElement('style')
  const navRule = previewCss.match(/[^{}]*#nv li \.keyword-filter-container\{[^}]+\}/)?.[0]
  expect(navRule).toBeTruthy()
  const colorRules = previewCss.match(/#nv li \.sht-keyword-nav(?: input)?\{[^}]+\}/g)?.join('') || ''
  style.textContent = `#nv li span{display:none;background:#fff}${navRule}${colorRules}`
  document.head.append(style)
  try {
    const li = document.createElement('li'), control = makeKeywordControl('navigation')
    li.append(control); requireFixture(document.querySelector('#nv ul')).append(li)
    expect(getComputedStyle(control).display).toBe('inline-flex')
    expect(getComputedStyle(control).backgroundColor).toBe('rgba(76, 14, 5, 0.32)')
    expect(previewCss).toContain('#nv li .sht-keyword-nav:focus-within')
    expect(previewCss).toContain('#nv li .sht-keyword-nav input::placeholder{color:#ffe3d6')
    const input = requireFixture(control.querySelector('input'))
    expect(getComputedStyle(input).color).toBe('rgb(255, 255, 255)')
    expect(getComputedStyle(input).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    const searchControl = makeKeywordControl()
    document.body.append(searchControl)
    expect(searchControl.classList.contains('sht-keyword-nav')).toBe(false)
    expect(getComputedStyle(searchControl).backgroundColor).toBe('rgb(255, 255, 255)')
    searchControl.remove()
    input.value = '普通,新帖'; requireFixture(control.querySelector('button')).click()
    expect(document.querySelector('#normalthread_2')?.classList.contains('sht-keyword-hidden')).toBe(true)
    expect(getKeywordLists().global).toEqual(['普通','新帖'])
    expect(input.value).toBe('')
    clearKeywords()
    expect(document.querySelector('#normalthread_2')?.classList.contains('sht-keyword-hidden')).toBe(false)
    input.value = '普通'; input.dispatchEvent(new KeyboardEvent('keydown', {key:'Enter',bubbles:true,cancelable:true}))
    expect(document.querySelector('#normalthread_2')?.classList.contains('sht-keyword-hidden')).toBe(true)
    const onManage = vi.fn(); window.addEventListener('sht:keyword-panel', onManage, { once: true }); control.querySelectorAll('button')[1].click(); expect(onManage).toHaveBeenCalledOnce()
  } finally { style.remove() }
})
