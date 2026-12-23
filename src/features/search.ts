import { isMobile, makeMobileControls, searchList, searchRows, titleSelector } from './layout'
import { MobilePager } from './mobile-pager'
import { getFilteredForums, keys } from '../services/config'
import { getPreview, previewQueue, fetchText } from '../services/fetch'
import { decorateRead } from './read'
import { filterKeywords, makeKeywordControl } from './keyword'
import { cardForumId } from './forum'
import { hasPreview, renderPreview } from './render'
import { currentPage, setCurrentPage, updatePageNumber } from './state'

export const FORUM_DATA = [
  { group:'在线视频区', items:[[41,'国产自拍'],[109,'中文字幕'],[42,'日韩无码'],[43,'日韩有码'],[44,'欧美风情'],[45,'卡通动漫'],[46,'剧情三级'],[149,'鲍鱼视频']] },
  { group:'原创BT电影', items:[[2,'国产自拍'],[36,'亚洲无码原创'],[37,'亚洲有码原创'],[107,'三级写真'],[103,'高清中文字幕'],[160,'VR视频区'],[104,'素人有码系列'],[38,'欧美无码'],[151,'4K原版'],[152,'韩国主播'],[39,'动漫原创'],[148,'鲍鱼直播盒子']] },
  { group:'原档收藏', items:[[145,'自提字幕区'],[146,'自译字幕区'],[121,'字幕分享区'],[159,'新作区']] },
  { group:'色花图片', items:[[155,'原创自拍区'],[125,'转贴自拍'],[50,'华人街拍区'],[48,'亚洲性爱'],[49,'欧美性爱'],[117,'卡通动漫'],[165,'套图下载']] },
  { group:'色花文学', items:[[154,'原创小说'],[135,'乱伦人妻'],[137,'青春校园'],[138,'武侠虚幻'],[136,'激情都市'],[139,'TXT小说下载']] },
  { group:'综合讨论区', items:[[95,'综合讨论区'],[166,'AI专区'],[141,'网友原创区'],[170,'个人导航'],[142,'转帖交流区'],[143,'求片问答悬赏区'],[96,'投诉建议区'],[97,'资源出售区'],[167,'失效贴回收'],[157,'投稿送邀请码']] },
] as const
const hidden = ['该主题需要回复才能浏览','内容隐藏需要，请点击进去查看','隐藏内容','此帖被隐藏','权限不足','积分不足','回复可见','购买主题','付费内容','需要权限','您无权访问','内容隐藏需要']
export function isHiddenPost(card: HTMLElement) { const excluded = getFilteredForums(); const fid = cardForumId(card); if (fid && excluded.includes(fid)) return true; if (localStorage.getItem(keys.hidePosts) === 'false') return false; const text = card.textContent || '', title = card.querySelector(titleSelector)?.textContent || ''; return hidden.some(word => text.includes(word)) || ['隐藏','权限','回复可见','积分不足'].some(word => title.includes(word)) || !!card.querySelector('.locked,.permission-denied,.reply-to-view') }
export function filterHidden(root: ParentNode) { root.querySelectorAll<HTMLElement>(searchRows).forEach(card => { if (isHiddenPost(card)) card.remove() }) }
export async function processSearchCards(root: ParentNode = document, priority: 'normal' | 'high' = 'normal') {
  filterHidden(root)
  const cards = [...root.querySelectorAll<HTMLElement>(searchRows)]
  await Promise.allSettled(cards.map(card => {
    if (card.dataset.shtPreviewReady) return Promise.resolve()
    const link = card.querySelector<HTMLAnchorElement>(titleSelector)
    if (!link) return Promise.resolve()
    card.dataset.shtPreviewReady = '1'
    decorateRead(link, card)
    return previewQueue.add(() => getPreview(link.href, priority)).then(preview => {
      if (!card.isConnected) return
      if (preview.forumId) card.dataset.shtForumId = preview.forumId
      if ((preview.hidden && localStorage.getItem(keys.hidePosts) !== 'false') || isHiddenPost(card)) {
        card.remove()
        return
      }
      if (hasPreview(preview)) {
        if (isMobile()) {
          const box = document.createElement('div')
          box.className = 'sht-mobile-preview'
          renderPreview(box, preview)
          card.append(box)
        } else renderPreview(card, preview)
      }
    }).catch(() => { card.dataset.shtPreviewReady = ''; console.warn('[花堂悦览] 搜索帖预览获取失败', link.href) })
  }))
  filterKeywords()
}
export function applyStickyLayout() { if (isMobile()) return; const ct = document.getElementById('ct'), tl = ct?.querySelector('.tl'), list = tl?.querySelector('#threadlist'); if (!ct || !tl || !list || document.getElementById('sticky-scroll-container')) return; const top = document.createElement('div'), middle = document.createElement('div'), bottom = document.createElement('div'); middle.id = 'sticky-scroll-container'; for (const el of [document.getElementById('toptb'), ct.querySelector('form.searchform'), tl.querySelector('.sttl')]) if (el) top.append(el); middle.append(list); const pagination = tl.querySelector('.pgs'); if (pagination) bottom.append(pagination); ct.replaceChildren(top,middle,bottom); document.body.classList.add('sht-search-layout') }
class SearchPager {
  private next = ''
  private enabled = false
  private loading = false
  private consecutive = 0
  private scroll: HTMLElement | null = null
  private loadingIndicator = document.createElement('div')
  private onScroll = () => { if (!this.enabled || this.loading || !this.next || !this.scroll) return; if (this.scroll.scrollTop + this.scroll.clientHeight >= this.scroll.scrollHeight - this.scroll.clientHeight * .8) void this.loadNext() }
  constructor() { this.loadingIndicator.className = 'sht-loading-indicator'; this.loadingIndicator.hidden = true }
  enable() { if (this.enabled) return; this.scroll = document.getElementById('sticky-scroll-container'); if (!this.scroll) return; this.enabled = true; this.next = document.querySelector<HTMLAnchorElement>('.pg a.nxt')?.href || ''; this.scroll.after(this.loadingIndicator); this.scroll.addEventListener('scroll', this.onScroll, {passive:true}); setTimeout(() => void this.ensureContent(), 300) }
  disable() { this.enabled = false; this.scroll?.removeEventListener('scroll', this.onScroll); this.loadingIndicator.hidden = true; if (currentPage() > 1) { const url = new URL(location.href); url.searchParams.set('page', String(currentPage())); location.assign(url.href) } }
  async ensureContent() { if (!this.enabled || this.loading || !this.next || !this.scroll || this.consecutive >= 10) return; if (this.scroll.scrollHeight < this.scroll.clientHeight * 1.8 || this.scroll.querySelectorAll('.pbw:not(.sht-keyword-hidden)').length < 8) { this.consecutive++; await this.loadNext(); if (this.enabled) setTimeout(() => void this.ensureContent(), 500) } else this.consecutive = 0 }
  async loadNext() { if (this.loading || !this.next) return; this.loading = true; this.loadingIndicator.hidden = false; this.loadingIndicator.textContent = '正在加载...'; try { const doc = new DOMParser().parseFromString(await fetchText(this.next), 'text/html'); const nextList = doc.querySelector('#threadlist > ul'), list = document.querySelector('#threadlist > ul'); if (!nextList || !list) throw new Error('搜索结果列表不存在'); filterHidden(nextList); const children = [...nextList.children]; children.forEach(child => list.append(child)); const newPg = doc.querySelector('.pg'), oldPg = document.querySelector('.pg'); if (newPg && oldPg) oldPg.replaceWith(newPg); else if (newPg) document.querySelector('#ct > div:last-child')?.append(newPg); setCurrentPage(parseInt(newPg?.querySelector('strong')?.textContent || String(currentPage()+1), 10)); this.next = document.querySelector<HTMLAnchorElement>('.pg a.nxt')?.href || ''; await processSearchCards(list); if (!children.length && !this.next) this.loadingIndicator.textContent = '已加载全部内容' } catch (error) { console.warn('[花堂悦览] 搜索翻页失败', error); this.loadingIndicator.textContent = '加载失败，滚动以重试' } finally { this.loading = false; if (this.next) setTimeout(() => { if (this.enabled) this.loadingIndicator.hidden = true }, 1500); else this.loadingIndicator.textContent = '已加载全部内容' } }
}
export function initSearch() { if (!searchList()) return; if (isMobile()) { initMobileSearch(); return } applyStickyLayout(); const pager = new SearchPager(); const title = document.querySelector<HTMLElement>('.sttl.mbn'); if (title) { title.classList.add('sht-search-title'); const controls = document.createElement('div'); controls.className = 'sht-search-controls'; controls.append(makeKeywordControl()); const settings = document.createElement('button'); settings.type = 'button'; settings.textContent = '脚本设置'; settings.addEventListener('click', () => window.dispatchEvent(new Event('sht:settings'))); controls.append(settings); const filter = document.createElement('button'); filter.textContent = '搜索过滤'; filter.addEventListener('click', () => window.dispatchEvent(new Event('sht:filter'))); controls.append(filter); const toggle = document.createElement('button'); let enabled = localStorage.getItem('searchPageInfiniteScroll') !== 'false'; const paint = () => { toggle.textContent = '无缝翻页'; toggle.setAttribute('aria-pressed', String(enabled)); if (enabled) pager.enable(); else pager.disable() }; toggle.addEventListener('click', () => { enabled = !enabled; localStorage.setItem('searchPageInfiniteScroll', String(enabled)); paint() }); controls.append(toggle); title.append(controls); paint() } void processSearchCards(document, 'high').then(() => pager.ensureContent()) }

function initMobileSearch() {
  const controls = makeMobileControls()
  if (controls.dataset.shtReady) return
  controls.dataset.shtReady = '1'
  const pager = new MobilePager(true, root => processSearchCards(root))
  const filter = document.createElement('button')
  filter.type = 'button'
  filter.textContent = '搜索过滤'
  filter.addEventListener('click', () => window.dispatchEvent(new Event('sht:filter')))
  const settings = document.createElement('button')
  settings.type = 'button'
  settings.textContent = '脚本设置'
  settings.addEventListener('click', () => window.dispatchEvent(new Event('sht:settings')))
  const toggle = document.createElement('button')
  toggle.type = 'button'
  let enabled = localStorage.getItem('searchPageInfiniteScroll') !== 'false'
  const paint = () => {
    toggle.textContent = '无缝翻页'
    toggle.setAttribute('aria-pressed', String(enabled))
    if (enabled) pager.enable(); else pager.disable()
  }
  toggle.addEventListener('click', () => { enabled = !enabled; localStorage.setItem('searchPageInfiniteScroll', String(enabled)); paint() })
  controls.append(settings, filter, toggle, makeKeywordControl())
  updatePageNumber()
  paint()
  void processSearchCards(document, 'high').then(() => pager.ensureContent())
  window.addEventListener('sht:keywords-changed', () => void pager.ensureContent())
}
