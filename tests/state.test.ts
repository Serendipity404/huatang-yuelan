import { requireFixture } from './require-fixture.ts'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { initPageState, setCurrentPage } from '../src/features/state'

beforeEach(() => {
  localStorage.clear()
  document.body.innerHTML = '<div class="pg"><strong>3</strong></div><div id="scrolltop"></div>'
  Object.defineProperty(document.getElementById('scrolltop'), 'offsetHeight', { value: 30 })
  vi.spyOn(window, 'prompt').mockReturnValue(null)
  vi.spyOn(window, 'alert').mockImplementation(() => {})
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

function setup(url: string) {
  const assign = vi.fn(), parsed = new URL(url, 'https://sehuatang.org')
  vi.stubGlobal('location', { href: parsed.href, pathname: parsed.pathname, search: parsed.search, assign })
  initPageState()
  return { assign, display: requireFixture(document.getElementById('page-number-display')), button: document.querySelector('#page-number-display button') as HTMLButtonElement, input: document.querySelector('#page-number-display input') as HTMLInputElement }
}

it('浮动页码是可用键盘激活的原生按钮，输入默认值随无缝加载更新', () => {
  const { button, input, display } = setup('/forum.php?mod=forumdisplay&fid=141&page=3')
  expect(button.tagName).toBe('BUTTON')
  expect(button.type).toBe('button')
  expect(button.tabIndex).toBe(0)
  expect(display.hidden).toBe(false)
  expect(button.getAttribute('aria-label')).toBe('跳转到指定页')
  setCurrentPage(8)
  expect(button.textContent).toBe('第8页')
  button.click()
  expect(input.hidden).toBe(false)
  expect(input.value).toBe('8')
  expect(document.activeElement).toBe(input)
  setCurrentPage(9)
  expect(input.value).toBe('8')
  expect(window.prompt).not.toHaveBeenCalled()
})

it.each(['', ' ', 'abc', '2.5', '0', '-1', '1e3', '9007199254740992'])('无效输入 %s 原位提示，不跳转或弹框', value => {
  const { button, input, assign } = setup('/search.php?searchid=123&page=3')
  button.click()
  input.value = value
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  expect(assign).not.toHaveBeenCalled()
  expect(input.getAttribute('aria-invalid')).toBe('true')
  expect(input.hidden).toBe(false)
  expect(window.prompt).not.toHaveBeenCalled()
  expect(window.alert).not.toHaveBeenCalled()
  input.dispatchEvent(new Event('input'))
  expect(input.hasAttribute('aria-invalid')).toBe(false)
})

it.each(['Escape', 'blur'])('通过 %s 取消原位编辑并恢复最新页码', action => {
  const { button, input, assign } = setup('/forum.php?mod=forumdisplay&fid=141&page=3')
  button.click()
  input.value = '12'
  setCurrentPage(4)
  if (action === 'blur') input.blur()
  else input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  expect(input.hidden).toBe(true)
  expect(button.hidden).toBe(false)
  expect(button.textContent).toBe('第4页')
  expect(assign).not.toHaveBeenCalled()
})

it.each([
  ['/forum.php?mod=forumdisplay&fid=141&page=3&orderby=dateline&filter=author', '/forum.php?mod=forumdisplay&fid=141&page=12&orderby=dateline&filter=author'],
  ['/forum-141-3.html?orderby=dateline&page=3', '/forum-141-12.html?orderby=dateline'],
  ['/search.php?mod=forum&searchid=123&orderby=dateline&ascdesc=desc&page=3', '/search.php?mod=forum&searchid=123&orderby=dateline&ascdesc=desc&page=12'],
])('跳转保留页面参数及无缝翻页设置：%s', (source, target) => {
  localStorage.setItem('normalPageInfiniteScroll', 'true')
  localStorage.setItem('searchPageInfiniteScroll', 'true')
  const { button, input, assign } = setup(source)
  button.click()
  input.value = ' 12 '
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  expect(assign).toHaveBeenCalledWith(`https://sehuatang.org${target}`)
  expect(localStorage.getItem('normalPageInfiniteScroll')).toBe('true')
  expect(localStorage.getItem('searchPageInfiniteScroll')).toBe('true')
})

it.each([{ isComposing: true }, { keyCode: 229 }])('IME 候选确认不提交桌面页码：%j', composition => {
  const { button, input, assign } = setup('/forum.php?mod=forumdisplay&fid=141&orderby=replies&page=3')
  button.click()
  input.value = '12'
  const enter = { key: 'Enter', bubbles: true, cancelable: true }
  input.dispatchEvent(new KeyboardEvent('keydown', { ...enter, ...composition }))
  expect(assign).not.toHaveBeenCalled()
  expect(input.hidden).toBe(false)
  input.dispatchEvent(new KeyboardEvent('keydown', enter))
  expect(assign).toHaveBeenCalledExactlyOnceWith('https://sehuatang.org/forum.php?mod=forumdisplay&fid=141&orderby=replies&page=12')
})

it.each([
  ['/search.php?page=3', '/search.php', ''],
  ['/search.php?kw=%E7%94%B2%20%E4%B9%99&page=3&page=4&orderby=dateline', '/search.php?kw=%E7%94%B2+%E4%B9%99&orderby=dateline', '甲 乙'],
])('保存搜索位置时移除页码并保留筛选参数：%s', (source, baseUrl, keyword) => {
  setup(source)
  setCurrentPage(8)
  expect(localStorage.getItem('lastSearchState')).toBe(JSON.stringify({ keyword, page: '8', baseUrl }))
})

it('继续沿用返回顶部控件的显示条件', () => {
  const { display } = setup('/search.php?searchid=123')
  requireFixture(document.getElementById('scrolltop')).style.visibility = 'hidden'
  setCurrentPage(4)
  expect(display.hidden).toBe(true)
})

it('页码和原有按钮组成同宽工具栏，编辑及换页后位置不变', () => {
  const top = requireFixture(document.getElementById('scrolltop'))
  top.innerHTML = '<span><a href="/forum.php" class="returnboard"><b>返回版块</b></a></span>'
  const content = document.createElement('div')
  content.id = 'wp'
  document.body.append(content)
  vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 0, 700, 900))
  const { display, button, input } = setup('/forum.php?mod=forumdisplay&fid=141&page=238')
  expect(display.parentElement).toBe(top)
  expect(top.firstElementChild).toBe(display)
  expect(top.querySelector('a')?.getAttribute('href')).toBe('/forum.php')
  expect(top.classList.contains('sht-page-toolbar')).toBe(true)
  setCurrentPage(238)
  const position = () => [top.style.getPropertyValue('--sht-toolbar-width'), top.style.getPropertyValue('--sht-toolbar-left')]
  const before = position()
  expect(before).toEqual(['72px', '808px'])
  button.click()
  input.value = '12'
  input.dispatchEvent(new Event('input'))
  expect(position()).toEqual(before)
  input.blur()
  setCurrentPage(12)
  expect(position()).toEqual(before)
})

it('窄窗口中工具栏留在视口范围内', () => {
  const content = document.createElement('div')
  content.id = 'wp'
  document.body.append(content)
  vi.spyOn(content, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1024, 900))
  setup('/forum.php?mod=forumdisplay&fid=141&page=12')
  const top = requireFixture(document.getElementById('scrolltop'))
  expect(top.style.getPropertyValue('--sht-toolbar-left')).toBe(`${window.innerWidth - 72 - 8}px`)
})
