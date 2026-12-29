import { requireFixture } from './require-fixture.ts'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
vi.mock('../src/services/fetch', () => ({ previewQueue: { add: (fn: () => Promise<unknown>) => fn() }, getPreview: async () => ({ images:[], links:{ed2k:[],magnet:[],xunlei:[],baidu:[]}, attachments:[] }), fetchText: vi.fn() }))
import { applyStickyLayout, filterHidden, initSearch, isHiddenPost, processSearchCards } from '../src/features/search'
import { addKeywords, clearKeywords, getKeywordLists, makeKeywordControl } from '../src/features/keyword'
import { initPageState } from '../src/features/state'
import { keys } from '../src/services/config'
import { fetchText } from '../src/services/fetch'
beforeEach(() => { history.replaceState(null, '', '/search.php'); localStorage.clear(); sessionStorage.clear(); document.body.innerHTML = '<div id="ct"><form class="searchform"></form><div class="tl"><div class="sttl mbn">搜索</div><div id="threadlist"><ul><li class="pbw"><div class="xs3"><a href="/thread-1-1-1.html">正常帖子</a></div><a href="forum-95-1.html">综合讨论区</a></li><li class="pbw"><div class="xs3"><a href="/thread-2-1-1.html">隐藏内容</a></div></li></ul></div><div class="pgs"><div class="pg"><strong>1</strong></div></div></div></div>' })
afterEach(() => {
  vi.useRealTimers()
  document.body.className = ''
})

it('搜索页按板块及隐藏帖过滤', () => {
  const list = document.querySelector('#threadlist')
  if (!list) throw new Error('Missing search list')
  filterHidden(list)
  expect(list.querySelectorAll('.pbw')).toHaveLength(1)
  localStorage.setItem(keys.filteredForums, JSON.stringify(['95']))
  const card = list.querySelector<HTMLElement>('.pbw')
  const forum = card?.querySelector<HTMLAnchorElement>('a[href^="forum-"]')
  if (!card || !forum) throw new Error('Missing search card or forum link')
  expect(isHiddenPost(card)).toBe(true)
  forum.href = 'forum.php?mod=forumdisplay&fid=95'
  expect(isHiddenPost(card)).toBe(true)
  filterHidden(list)
  expect(list.querySelectorAll('.pbw')).toHaveLength(0)
})
it('搜索页固定布局保留可滚动帖子及分页', () => { applyStickyLayout(); expect(document.querySelector('#sticky-scroll-container #threadlist')).toBeTruthy(); expect(document.querySelector('#ct > div:last-child .pg')).toBeTruthy(); expect(document.querySelector('.sttl.mbn')).toBeTruthy() })
it('新追加的搜索帖子先过滤再处理，关键词可复原', async () => { const list = requireFixture(document.querySelector('#threadlist > ul')); await processSearchCards(list); expect(list.querySelectorAll('.pbw')).toHaveLength(1); const card = document.createElement('li'); card.className = 'pbw'; card.innerHTML = '<div class="xs3"><a href="/thread-3-1-1.html">正常新帖</a></div>'; list.append(card); addKeywords('新帖'); await processSearchCards(list); expect(card.classList.contains('sht-keyword-hidden')).toBe(true); clearKeywords(); expect(card.classList.contains('sht-keyword-hidden')).toBe(false) })
it('搜索页关键词按钮、回车及持久列表对新增帖子持续生效', async () => {
  const control = makeKeywordControl()
  requireFixture(document.querySelector('.sttl')).append(control)
  const input = requireFixture(control.querySelector('input')), list = requireFixture(document.querySelector('#threadlist > ul'))
  input.value = '正常'; requireFixture(control.querySelector('button')).click()
  expect(list.querySelector('.pbw')?.classList.contains('sht-keyword-hidden')).toBe(true)
  const card = document.createElement('li'); card.className = 'pbw'; card.innerHTML = '<div class="xs3"><a href="/thread-3-1-1.html">正常新帖</a></div>'; list.append(card)
  await processSearchCards(list)
  expect(card.classList.contains('sht-keyword-hidden')).toBe(true)
  clearKeywords()
  expect(card.classList.contains('sht-keyword-hidden')).toBe(false)
  input.value = '新帖'; input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  expect(card.classList.contains('sht-keyword-hidden')).toBe(true)
  expect(getKeywordLists().global).toEqual(['新帖'])
})

it('搜索翻页响应缺少列表时保留下一页，滚动后重试并追加可见结果', async () => {
  vi.useFakeTimers()
  const next = new URL('/search.php?kw=测试&orderby=dateline&page=2', location.href).href
  document.querySelector('.pg')?.insertAdjacentHTML('beforeend', `<a class="nxt" href="${next}">下一页</a>`)
  localStorage.setItem('searchPageInfiniteScroll', 'false')
  vi.mocked(fetchText)
    .mockResolvedValueOnce('<div>请重新登录</div>')
    .mockResolvedValueOnce('<div id="threadlist"><ul><li class="pbw">正常追加一</li><li class="pbw">隐藏内容</li><li class="pbw">正常追加二</li></ul></div><div class="pg"><strong>2</strong></div>')
  initPageState()
  initSearch()
  await vi.advanceTimersByTimeAsync(0)
  document.querySelector<HTMLButtonElement>('.sht-search-controls button[aria-pressed]')?.click()
  const scroll = document.querySelector('#sticky-scroll-container')
  scroll?.dispatchEvent(new Event('scroll'))
  await vi.advanceTimersByTimeAsync(0)

  const indicator = document.querySelector('.sht-loading-indicator')
  expect(indicator?.textContent).toBe('加载失败，滚动以重试')
  expect(indicator?.getAttribute('title')).toBe('搜索结果列表不存在')
  expect(document.querySelector('.pg strong')?.textContent).toBe('1')

  scroll?.dispatchEvent(new Event('scroll'))
  await vi.advanceTimersByTimeAsync(0)

  expect(fetchText).toHaveBeenCalledTimes(2)
  expect(fetchText).toHaveBeenNthCalledWith(1, next)
  expect(fetchText).toHaveBeenNthCalledWith(2, next)
  expect(document.querySelector('.pg strong')?.textContent).toBe('2')
  expect(indicator?.textContent).toBe('已加载全部内容')
  expect(indicator?.hasAttribute('title')).toBe(false)
  expect(scroll?.querySelectorAll('.pbw')).toHaveLength(3)
  expect(scroll?.textContent).toContain('正常追加一')
  expect(scroll?.textContent).toContain('正常追加二')
  expect(scroll?.textContent).not.toContain('隐藏内容')
})
