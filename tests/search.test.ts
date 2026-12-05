import { beforeEach, expect, it, vi } from 'vitest'
vi.mock('../src/services/fetch', () => ({ previewQueue: { add: (fn: () => Promise<unknown>) => fn() }, getPreview: async () => ({ images:[], links:{ed2k:[],magnet:[],xunlei:[],baidu:[]}, attachments:[] }), fetchText: vi.fn() }))
import { applyStickyLayout, filterHidden, isHiddenPost, processSearchCards } from '../src/features/search'
import { keys } from '../src/services/config'
import { addKeywords, clearKeywords, filterKeywords, getKeywordLists, makeKeywordControl } from '../src/features/keyword'
beforeEach(() => { history.replaceState(null, '', '/search.php'); localStorage.clear(); sessionStorage.clear(); document.body.innerHTML = '<div id="ct"><form class="searchform"></form><div class="tl"><div class="sttl mbn">搜索</div><div id="threadlist"><ul><li class="pbw"><div class="xs3"><a href="/thread-1-1-1.html">正常帖子</a></div><a href="forum-95-1.html">综合讨论区</a></li><li class="pbw"><div class="xs3"><a href="/thread-2-1-1.html">隐藏内容</a></div></li></ul></div><div class="pgs"><div class="pg"><strong>1</strong></div></div></div></div>' })
it('搜索页按板块及隐藏帖过滤', () => { const list = document.querySelector('#threadlist')!; filterHidden(list); expect(list.querySelectorAll('.pbw')).toHaveLength(1); localStorage.setItem(keys.filteredForums, JSON.stringify(['95'])); expect(isHiddenPost(list.querySelector('.pbw') as HTMLElement)).toBe(true); (list.querySelector('.pbw a[href^="forum-"]') as HTMLAnchorElement).href='forum.php?mod=forumdisplay&fid=95'; expect(isHiddenPost(list.querySelector('.pbw') as HTMLElement)).toBe(true); filterHidden(list); expect(list.querySelectorAll('.pbw')).toHaveLength(0) })
it('搜索页固定布局保留可滚动帖子及分页', () => { applyStickyLayout(); expect(document.querySelector('#sticky-scroll-container #threadlist')).toBeTruthy(); expect(document.querySelector('#ct > div:last-child .pg')).toBeTruthy(); expect(document.querySelector('.sttl.mbn')).toBeTruthy() })
it('新追加的搜索帖子先过滤再处理，关键词可复原', async () => { const list = document.querySelector('#threadlist > ul')!; await processSearchCards(list); expect(list.querySelectorAll('.pbw')).toHaveLength(1); const card = document.createElement('li'); card.className = 'pbw'; card.innerHTML = '<div class="xs3"><a href="/thread-3-1-1.html">正常新帖</a></div>'; list.append(card); addKeywords('新帖'); await processSearchCards(list); expect(card.classList.contains('sht-keyword-hidden')).toBe(true); clearKeywords(); expect(card.classList.contains('sht-keyword-hidden')).toBe(false) })
it('搜索页关键词按钮、回车及持久列表对新增帖子持续生效', async () => {
  const control = makeKeywordControl()
  document.querySelector('.sttl')!.append(control)
  const input = control.querySelector('input')!, list = document.querySelector('#threadlist > ul')!
  input.value = '正常'; control.querySelector('button')!.click()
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
