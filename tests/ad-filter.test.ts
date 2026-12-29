import { requireFixture } from './require-fixture.ts'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

const css = readFileSync('src/styles/preview.css', 'utf8')

describe('forum ad filtering', () => {
  const style = document.createElement('style')
  style.textContent = css
  beforeEach(() => { document.head.append(style) })
  afterEach(() => {
    style.remove()
    document.body.classList.remove('bg')
    document.body.replaceChildren()
  })

  function hiddenElements() {
    return [...document.body.querySelectorAll('*')].filter(el => getComputedStyle(el).display === 'none')
  }

  it('hides both promotion bars while keeping navigation and external links', () => {
    const bar = '<div class="show-text cl"><a class="js-randomBg">Ad</a></div>'
    document.body.innerHTML = `<div id="wp">${bar}
      <nav class="show-text cl"><a href="https://example.org/">Home</a></nav>
      <div><a class="js-randomBg">Link</a></div>${bar}</div>`
    expect(hiddenElements()).toEqual([...document.querySelectorAll('div.show-text')])
  })

  it('collapses only standalone anonymous ad bodies, including appended ones', () => {
    const ad = '<tr><td colspan="5"><div class="show-text2">Ad</div></td></tr>'
    const post = '<tr><td>Post</td></tr>'
    document.body.innerHTML = `<table id="threadlisttableid">
      <tbody id="normalthread_1">${post}</tbody><tbody>${ad}${post}</tbody>
      <tbody id="normalthread_2">${ad}</tbody>
      <tbody><tr><td colspan="5"><div class="show-text2"></div><a>Attachment</a></td></tr></tbody>
    </table>`
    const table = requireFixture(document.querySelector('table'))
    table.insertAdjacentHTML('beforeend', `<tbody>${ad}</tbody>`)
    expect(hiddenElements()).toEqual([table.lastElementChild])
  })

  it('keeps mobile threads with inline promotions and hides standalone ad cards', () => {
    const links = '<a target="_blank">Ad</a>'.repeat(2)
    document.body.classList.add('bg')
    document.body.innerHTML = `
      <div class="show-text cl ad"><div class="items"><div class="item"><a>Ad</a></div></div></div>
      <div class="threadlist n5-ztlb">
        <div class="n5_htmk ad"><p class="n5_htnrjj">${links}</p></div>
        <div class="n5_htmk"><p class="n5_htnrjj">${links}<a href="?mod=viewthread">Post</a></p>
          <div class="n5_mktbys"><div class="show-text3 ad"><a class="js-appJump">App</a></div></div>
        </div>
      </div>
      <div class="postlist n5-bbsnr">
        <div class="card ad"><div class="card-body"><div class="show-text2"><a>Ad</a></div></div></div>
        <div class="plc ad"><div class="show-text4"><div class="n5_nrytb">AD</div></div></div>
        <div class="plc"><div class="message"><div class="show-text4">Reply</div></div></div>
      </div>`
    expect(hiddenElements()).toEqual([...document.querySelectorAll('.ad')])
  })

  it('keeps lookalikes in post content and cards without an app link', () => {
    const ads = `<div class="show-text2 pad-tb-10">Ad</div>
      <div class="show-text4"><div><a class="js-appJump" href="https://example.org/">App</a></div></div>`
    document.body.innerHTML = `<div id="postlist">${ads}
      <div class="t_f">${ads}<a href="https://example.org/">Source</a></div>
      <div class="show-text4">Reply</div></div>`
    expect(hiddenElements()).toEqual([...document.querySelectorAll('#postlist > div')].slice(0, 2))
  })
})
