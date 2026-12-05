import { beforeEach, expect, it, vi } from 'vitest'
vi.mock('../src/services/fetch', () => ({ previewQueue: { add: (fn: () => Promise<unknown>) => fn() }, getPreview: async () => ({ images:[], links:{ed2k:[],magnet:[],xunlei:[],baidu:[]}, attachments:[] }) }))
import { processNormalRows } from '../src/features/normal'
import { addKeywords, clearKeywords, filterKeywords, getKeywordLists, makeKeywordControl } from '../src/features/keyword'
import { readFileSync } from 'node:fs'
const previewCss = readFileSync('src/styles/preview.css', 'utf8')
beforeEach(() => { history.replaceState(null, '', '/forum.php?mod=forumdisplay&fid=141&orderby=dateline'); localStorage.clear(); document.body.innerHTML = '<div id="nv"><ul></ul></div><div id="threadlist"><table id="threadlisttableid"><tbody id="stickthread_1"><tr><th><a class="s xst">公告</a></th></tr></tbody><tbody id="normalthread_2"><tr><td class="icn"><img src="icon.png"></td><th><a class="s xst" href="/forum.php?mod=viewthread&tid=2">普通标题</a></th></tr></tbody></table></div>'; sessionStorage.clear() })
it('隐藏置顶并为普通帖建立已读控制', () => { processNormalRows(); expect(document.querySelector('#stickthread_1')?.classList.contains('sht-special-hidden')).toBe(true); expect(document.querySelectorAll('#normalthread_2 .sht-read-icon')).toHaveLength(1) })
it('板块专用关键词重新处理新增帖子，清空后复原', () => { processNormalRows(); addKeywords('普通','141'); expect(document.querySelector('#normalthread_2')?.classList.contains('sht-keyword-hidden')).toBe(true); const tbody = document.createElement('tbody'); tbody.id='normalthread_3'; tbody.innerHTML='<tr><th><a class="s xst" href="/thread-3-1-1.html">新的普通标题</a></th></tr>'; document.querySelector('table')!.append(tbody); processNormalRows(); expect(tbody.classList.contains('sht-keyword-hidden')).toBe(true); clearKeywords('141'); expect(tbody.classList.contains('sht-keyword-hidden')).toBe(false) })
it('导航栏关键词输入框不被站点隐藏，文字可见且按钮/回车添加生效', () => {
  const style = document.createElement('style')
  const navRule = previewCss.match(/[^{}]*#nv li \.keyword-filter-container\{[^}]+\}/)?.[0]
  expect(navRule).toBeTruthy()
  const colorRules = previewCss.match(/#nv li \.sht-keyword-nav(?: input)?\{[^}]+\}/g)?.join('') || ''
  style.textContent = `#nv li span{display:none;background:#fff}${navRule}${colorRules}`
  document.head.append(style)
  try {
    const li = document.createElement('li'), control = makeKeywordControl(true)
    li.append(control); document.querySelector('#nv ul')!.append(li)
    expect(getComputedStyle(control).display).toBe('inline-flex')
    expect(getComputedStyle(control).backgroundColor).toBe('rgba(76, 14, 5, 0.32)')
    expect(previewCss).toContain('#nv li .sht-keyword-nav:focus-within')
    expect(previewCss).toContain('#nv li .sht-keyword-nav input::placeholder{color:#ffe3d6')
    const input = control.querySelector('input')!
    expect(getComputedStyle(input).color).toBe('rgb(255, 255, 255)')
    expect(getComputedStyle(input).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    const searchControl = makeKeywordControl()
    document.body.append(searchControl)
    expect(searchControl.classList.contains('sht-keyword-nav')).toBe(false)
    expect(getComputedStyle(searchControl).backgroundColor).toBe('rgb(255, 255, 255)')
    searchControl.remove()
    input.value = '普通,新帖'; control.querySelector('button')!.click()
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
