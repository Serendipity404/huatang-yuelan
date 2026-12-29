import { isMobile, makeMobileControls, searchList, searchRows, titleSelector } from './layout.ts'
import { MobilePager } from './mobile-pager.ts'
import { makeInfiniteScrollToggle, makePanelButton } from './listing-controls.ts'
import { getFilteredForums, keys } from '../services/config.ts'
import { getPreview, previewQueue, fetchText } from '../services/fetch.ts'
import { decorateRead } from './read.ts'
import { filterKeywords, makeKeywordControl } from './keyword.ts'
import { cardForumId } from './forum.ts'
import { hasPreview, renderPreview } from './render.ts'
import { currentPage, setCurrentPage, updatePageNumber } from './state.ts'

export const FORUM_DATA = [
  { group:'在线视频区', items:[[41,'国产自拍'],[109,'中文字幕'],[42,'日韩无码'],[43,'日韩有码'],[44,'欧美风情'],[45,'卡通动漫'],[46,'剧情三级'],[149,'鲍鱼视频']] },
  { group:'原创BT电影', items:[[2,'国产自拍'],[36,'亚洲无码原创'],[37,'亚洲有码原创'],[107,'三级写真'],[103,'高清中文字幕'],[160,'VR视频区'],[104,'素人有码系列'],[38,'欧美无码'],[151,'4K原版'],[152,'韩国主播'],[39,'动漫原创'],[148,'鲍鱼直播盒子']] },
  { group:'原档收藏', items:[[145,'自提字幕区'],[146,'自译字幕区'],[121,'字幕分享区'],[159,'新作区']] },
  { group:'色花图片', items:[[155,'原创自拍区'],[125,'转贴自拍'],[50,'华人街拍区'],[48,'亚洲性爱'],[49,'欧美性爱'],[117,'卡通动漫'],[165,'套图下载']] },
  { group:'色花文学', items:[[154,'原创小说'],[135,'乱伦人妻'],[137,'青春校园'],[138,'武侠虚幻'],[136,'激情都市'],[139,'TXT小说下载']] },
  { group:'综合讨论区', items:[[95,'综合讨论区'],[166,'AI专区'],[141,'网友原创区'],[170,'个人导航'],[142,'转帖交流区'],[143,'求片问答悬赏区'],[96,'投诉建议区'],[97,'资源出售区'],[167,'失效贴回收'],[157,'投稿送邀请码']] },
] as const
const hidden = ['该主题需要回复才能浏览','内容隐藏需要，请点击进去查看','隐藏内容','此帖被隐藏','权限不足','积分不足','回复可见','购买主题','付费内容','需要权限','您无权访问','内容隐藏需要']

export function isHiddenPost(card: HTMLElement) {
  const excluded = getFilteredForums()
  const fid = cardForumId(card)
  if (fid && excluded.includes(fid)) return true
  if (localStorage.getItem(keys.hidePosts) === 'false') return false
  const text = card.textContent || ''
  const title = card.querySelector(titleSelector)?.textContent || ''
  return hidden.some(word => text.includes(word))
    || ['隐藏', '权限', '回复可见', '积分不足'].some(word => title.includes(word))
    || card.querySelector('.locked,.permission-denied,.reply-to-view') !== null
}

export function filterHidden(root: ParentNode) {
  root.querySelectorAll<HTMLElement>(searchRows).forEach(card => {
    if (isHiddenPost(card)) card.remove()
  })
}

async function processSearchCard(card: HTMLElement, priority: 'normal' | 'high') {
  if (card.dataset.shtPreviewReady) return
  const link = card.querySelector<HTMLAnchorElement>(titleSelector)
  if (!link) return
  card.dataset.shtPreviewReady = '1'
  try {
    decorateRead(link, card)
    const preview = await previewQueue.add(() => getPreview(link.href, priority))
    if (!card.isConnected) return
    if (preview.forumId) card.dataset.shtForumId = preview.forumId
    if ((preview.hidden && localStorage.getItem(keys.hidePosts) !== 'false') || isHiddenPost(card)) {
      card.remove()
      return
    }
    if (!hasPreview(preview)) return
    if (isMobile()) {
      const box = document.createElement('div')
      box.className = 'sht-mobile-preview'
      renderPreview(box, preview)
      card.append(box)
    } else renderPreview(card, preview)
  } catch (error) {
    card.dataset.shtPreviewReady = ''
    throw error
  }
}

export async function processSearchCards(root: ParentNode = document, priority: 'normal' | 'high' = 'normal') {
  filterHidden(root)
  const cards = [...root.querySelectorAll<HTMLElement>(searchRows)]
  await Promise.allSettled(cards.map(card => processSearchCard(card, priority)))
  filterKeywords()
}

export function applyStickyLayout() {
  if (isMobile()) return
  const ct = document.querySelector('#ct')
  const tl = ct?.querySelector('.tl')
  const list = tl?.querySelector('#threadlist')
  if (!ct || !tl || !list || document.querySelector('#sticky-scroll-container')) return
  const top = document.createElement('div')
  const middle = document.createElement('div')
  const bottom = document.createElement('div')
  middle.id = 'sticky-scroll-container'
  for (const el of [document.querySelector('#toptb'), ct.querySelector('form.searchform'), tl.querySelector('.sttl')]) {
    if (el) top.append(el)
  }
  middle.append(list)
  const pagination = tl.querySelector('.pgs')
  if (pagination) bottom.append(pagination)
  ct.replaceChildren(top, middle, bottom)
  document.body.classList.add('sht-search-layout')
}

function replaceSearchPagination(doc: Document) {
  const newPg = doc.querySelector('.pg')
  if (!newPg) return currentPage() + 1
  const oldPg = document.querySelector('.pg')
  if (oldPg) oldPg.replaceWith(newPg)
  else document.querySelector('#ct > div:last-child')?.append(newPg)
  return parseInt(newPg.querySelector('strong')?.textContent || String(currentPage() + 1), 10)
}

class SearchPager {
  private next = ''
  private enabled = false
  private loading = false
  private consecutive = 0
  private scroll: HTMLElement | null = null
  private loadingIndicator = document.createElement('div')
  private onScroll = () => {
    if (!this.enabled || this.loading || !this.next || !this.scroll) return
    if (this.scroll.scrollTop + this.scroll.clientHeight >= this.scroll.scrollHeight - this.scroll.clientHeight * .8) {
      void this.requestNext()
    }
  }

  constructor() {
    this.loadingIndicator.className = 'sht-loading-indicator'
    this.loadingIndicator.hidden = true
  }

  enable() {
    if (this.enabled) return
    this.scroll = document.querySelector('#sticky-scroll-container')
    if (!this.scroll) return
    this.enabled = true
    this.next = document.querySelector<HTMLAnchorElement>('.pg a.nxt')?.href || ''
    this.scroll.after(this.loadingIndicator)
    this.scroll.addEventListener('scroll', this.onScroll, { passive: true })
    setTimeout(() => void this.ensureContent(), 300)
  }

  disable() {
    this.enabled = false
    this.scroll?.removeEventListener('scroll', this.onScroll)
    this.loadingIndicator.hidden = true
    if (currentPage() <= 1) return
    let url: URL
    try {
      url = new URL(location.href)
    } catch (cause) {
      throw new TypeError('无法解析当前搜索地址', { cause })
    }
    url.searchParams.set('page', String(currentPage()))
    location.assign(url.href)
  }

  async ensureContent() {
    if (!this.enabled || this.loading || !this.next || !this.scroll || this.consecutive >= 10) return
    if (this.scroll.scrollHeight < this.scroll.clientHeight * 1.8 || this.scroll.querySelectorAll('.pbw:not(.sht-keyword-hidden)').length < 8) {
      this.consecutive++
      await this.requestNext()
      if (this.enabled) setTimeout(() => void this.ensureContent(), 500)
    } else this.consecutive = 0
  }

  private async requestNext() {
    if (this.loading || !this.next) return
    this.loading = true
    this.loadingIndicator.hidden = false
    this.loadingIndicator.textContent = '正在加载...'
    this.loadingIndicator.removeAttribute('title')
    try {
      await this.loadNext(this.next)
      if (!this.next) this.loadingIndicator.textContent = '已加载全部内容'
    } catch (error) {
      this.loadingIndicator.textContent = '加载失败，滚动以重试'
      if (error instanceof Error) this.loadingIndicator.title = error.message
    } finally {
      this.loading = false
      if (this.next) setTimeout(() => { if (this.enabled) this.loadingIndicator.hidden = true }, 1500)
    }
  }

  private async loadNext(href: string) {
    const doc = new DOMParser().parseFromString(await fetchText(href), 'text/html')
    const nextList = doc.querySelector('#threadlist > ul')
    const list = document.querySelector('#threadlist > ul')
    if (!nextList || !list) throw new Error('搜索结果列表不存在')
    filterHidden(nextList)
    for (const child of nextList.querySelectorAll(':scope > *')) list.append(child)
    setCurrentPage(replaceSearchPagination(doc))
    this.next = document.querySelector<HTMLAnchorElement>('.pg a.nxt')?.href || ''
    await processSearchCards(list)
  }
}

function makeSearchToggle(pager: SearchPager | MobilePager) {
  return makeInfiniteScrollToggle('searchPageInfiniteScroll', true, enabled => {
    if (enabled) pager.enable()
    else pager.disable()
  })
}

function setupSearchControls(title: HTMLElement, pager: SearchPager) {
  title.classList.add('sht-search-title')
  const controls = document.createElement('div')
  controls.className = 'sht-search-controls'
  const { toggle, apply } = makeSearchToggle(pager)
  controls.append(makeKeywordControl(), makePanelButton('settings'), makePanelButton('filter'), toggle)
  title.append(controls)
  apply()
}

function fillSearchResults(pager: SearchPager | MobilePager) {
  void processSearchCards(document, 'high').then(() => pager.ensureContent()).catch(error => {
    queueMicrotask(() => { throw error })
  })
}

export function initSearch() {
  if (!searchList()) return
  if (isMobile()) {
    initMobileSearch()
    return
  }
  applyStickyLayout()
  const pager = new SearchPager()
  const title = document.querySelector<HTMLElement>('.sttl.mbn')
  if (title) setupSearchControls(title, pager)
  void fillSearchResults(pager)
}

function initMobileSearch() {
  const controls = makeMobileControls()
  if (controls.dataset.shtReady) return
  controls.dataset.shtReady = '1'
  const pager = new MobilePager(true, processSearchCards)
  const { toggle, apply } = makeSearchToggle(pager)
  controls.append(makePanelButton('settings'), makePanelButton('filter'), toggle, makeKeywordControl())
  updatePageNumber()
  apply()
  void fillSearchResults(pager)
  window.addEventListener('sht:keywords-changed', () => void pager.ensureContent())
}
