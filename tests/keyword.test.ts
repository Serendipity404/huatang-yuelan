import { requireFixture } from './require-fixture.ts'
import { beforeEach, expect, it } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import KeywordPanel from '../src/components/KeywordPanel.vue'
import { addKeywords, clearKeywords, filterKeywords, getKeywordLists, parseKeywords, removeKeyword } from '../src/features/keyword'
import { keys } from '../src/services/config'

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); history.replaceState(null, '', '/forum.php?mod=forumdisplay&fid=141'); document.body.innerHTML = '<table id="threadlisttableid"><tbody id="normalthread_1"><tr><th>苹果 香蕉</th></tr></tbody><tbody id="normalthread_2"><tr><th>草莓</th></tr></tbody></table>' })
it('批量解析去重、大小写不敏感，全站和板块按 OR 匹配且持久化', () => {
  expect(parseKeywords(' Apple,香蕉，APPLE\n草莓 ; 香蕉')).toEqual(['apple','香蕉','草莓'])
  addKeywords('苹果'); addKeywords('香蕉,草莓','141')
  expect(document.querySelector('#normalthread_1')?.classList.contains('sht-keyword-hidden')).toBe(true)
  expect(document.querySelector('#normalthread_2')?.classList.contains('sht-keyword-hidden')).toBe(true)
  expect(JSON.parse(requireFixture(localStorage.getItem(keys.keywordLists)))).toEqual({ global:['苹果'], forums:{ '141':['香蕉','草莓'] } })
  document.querySelector('#normalthread_1')?.classList.remove('sht-keyword-hidden')
  filterKeywords() // simulates another page load after localStorage has been saved
  expect(document.querySelector('#normalthread_1')?.classList.contains('sht-keyword-hidden')).toBe(true)
  removeKeyword('草莓','141')
  expect(document.querySelector('#normalthread_2')?.classList.contains('sht-keyword-hidden')).toBe(false)
  clearKeywords(); clearKeywords('141')
  expect(document.querySelector('#normalthread_1')?.classList.contains('sht-keyword-hidden')).toBe(false)
})
it('板块专用词在其他普通板块不生效，返回原板块仍生效', () => {
  addKeywords('苹果','141')
  expect(document.querySelector('#normalthread_1')?.classList.contains('sht-keyword-hidden')).toBe(true)
  history.replaceState(null,'','/forum.php?mod=forumdisplay&fid=95')
  filterKeywords()
  expect(document.querySelector('#normalthread_1')?.classList.contains('sht-keyword-hidden')).toBe(false)
  history.replaceState(null,'','/forum-141-1.html')
  filterKeywords()
  expect(document.querySelector('#normalthread_1')?.classList.contains('sht-keyword-hidden')).toBe(true)
})
it('迁移旧会话关键词一次，删除后不会反复导入', () => {
  sessionStorage.setItem(keys.keyword,'旧词 新词')
  expect(getKeywordLists().global).toEqual(['旧词','新词'])
  expect(sessionStorage.getItem(keys.keyword)).toBeNull()
  removeKeyword('旧词')
  expect(getKeywordLists().global).toEqual(['新词'])
})
it('载入历史关键词时保留有效的全站和板块词', () => {
  localStorage.setItem(keys.keywordLists, JSON.stringify({
    global: [' Apple ', 3, 'apple'],
    forums: { '141': [' 甲 ', null], '95': '乙', invalid: ['丙'] },
  }))
  expect(getKeywordLists()).toEqual({ global: ['apple'], forums: { '141': ['甲'] } })
})

it('搜索结果仅应用全站词与自身板块词，缺失板块不误屏蔽', () => {
  history.replaceState(null,'','/search.php')
  document.body.innerHTML = '<div id="threadlist"><ul><li class="pbw" id="c141">香蕉 <a href="forum.php?mod=forumdisplay&fid=141">网友原创区</a></li><li class="pbw" id="c95">香蕉 <a href="forum-95-1.html">综合讨论区</a></li><li class="pbw" id="unknown">香蕉</li><li class="pbw" id="global">苹果</li></ul></div>'
  addKeywords('香蕉','141'); addKeywords('苹果')
  expect(document.querySelector('#c141')?.classList.contains('sht-keyword-hidden')).toBe(true)
  expect(document.querySelector('#c95')?.classList.contains('sht-keyword-hidden')).toBe(false)
  expect(document.querySelector('#unknown')?.classList.contains('sht-keyword-hidden')).toBe(false)
  expect(document.querySelector('#global')?.classList.contains('sht-keyword-hidden')).toBe(true)
  const added = document.createElement('li'); added.className = 'pbw'; added.textContent = '香蕉'; added.innerHTML += ' <a href="forum.php?mod=forumdisplay&fid=141">网友原创区</a>'; requireFixture(document.querySelector('#threadlist ul')).append(added)
  filterKeywords(); expect(added.classList.contains('sht-keyword-hidden')).toBe(true)
})
it('Vue 管理面板支持选板块、批量添加与单项删除', async () => {
  const root = document.createElement('div'); document.body.append(root)
  const app = createApp({ render: () => h(KeywordPanel) }); app.mount(root)
  try {
    const select = requireFixture(root.querySelector('select')), textarea = requireFixture(root.querySelector('textarea'))
    select.value = '141'; select.dispatchEvent(new Event('change')); await nextTick()
    textarea.value = '甲，乙'; textarea.dispatchEvent(new Event('input')); await nextTick()
    requireFixture(root.querySelector<HTMLButtonElement>('.sht-keyword-add')).click(); await nextTick()
    expect(getKeywordLists().forums['141']).toEqual(['甲','乙'])
    expect(root.querySelectorAll('.sht-keyword-tag')).toHaveLength(2)
    requireFixture(root.querySelector<HTMLButtonElement>('[aria-label="删除关键词 甲"]')).click(); await nextTick()
    expect(getKeywordLists().forums['141']).toEqual(['乙'])
  } finally { app.unmount(); root.remove() }
})
