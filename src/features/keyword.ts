import { normalRows, searchRows } from './layout'
import { keys } from '../services/config'
import { cardForumId, currentForumId } from './forum'

export interface KeywordLists { global: string[]; forums: Record<string, string[]> }
const empty = (): KeywordLists => ({ global: [], forums: {} })
const unique = (items: string[]): string[] => [...new Set(items.map(value => value.trim().toLocaleLowerCase()).filter(Boolean))]
export function parseKeywords(input: string): string[] { return unique(input.split(/[\s,，、;；]+/)) }

export function getKeywordLists(): KeywordLists {
  let stored: KeywordLists = empty()
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(keys.keywordLists) || 'null')
    if (parsed && typeof parsed === 'object') {
      const data = parsed as Partial<KeywordLists>
      stored.global = Array.isArray(data.global) ? unique(data.global.filter((value): value is string => typeof value === 'string')) : []
      if (data.forums && typeof data.forums === 'object') for (const [fid, values] of Object.entries(data.forums)) {
        if (/^\d+$/.test(fid) && Array.isArray(values)) stored.forums[fid] = unique(values.filter((value): value is string => typeof value === 'string'))
      }
    }
  } catch { /* corrupted storage is ignored */ }
  // v1.13.1 and earlier stored a space-separated string for the current tab.
  const legacy = sessionStorage.getItem(keys.keyword)
  if (legacy) {
    stored.global = unique([...stored.global, ...parseKeywords(legacy)])
    localStorage.setItem(keys.keywordLists, JSON.stringify(stored))
    sessionStorage.removeItem(keys.keyword)
  }
  return stored
}

function save(lists: KeywordLists) { localStorage.setItem(keys.keywordLists, JSON.stringify(lists)); filterKeywords(); window.dispatchEvent(new Event('sht:keywords-changed')) }
export function addKeywords(text: string, fid: string | null = null): string[] {
  const added = parseKeywords(text)
  if (!added.length || fid !== null && !/^\d+$/.test(fid)) return []
  const lists = getKeywordLists(), old = fid ? lists.forums[fid] || [] : lists.global
  const combined = unique([...old, ...added])
  if (combined.length !== old.length) { if (fid) lists.forums[fid] = combined; else lists.global = combined; save(lists) }
  return added
}
export function removeKeyword(word: string, fid: string | null = null) {
  const lists = getKeywordLists(), old = fid ? lists.forums[fid] || [] : lists.global
  const next = old.filter(value => value !== word.toLocaleLowerCase())
  if (next.length === old.length) return
  if (fid) { if (next.length) lists.forums[fid] = next; else delete lists.forums[fid] } else lists.global = next
  save(lists)
}
export function clearKeywords(fid: string | null = null) {
  const lists = getKeywordLists()
  if (fid) { if (!lists.forums[fid]) return; delete lists.forums[fid] }
  else { if (!lists.global.length) return; lists.global = [] }
  save(lists)
}
export function filterKeywords() {
  const lists = getKeywordLists(), search = location.pathname.endsWith('search.php'), fid = search ? null : currentForumId()
  document.querySelectorAll<HTMLElement>(search ? searchRows : normalRows).forEach(row => {
    const words = [...lists.global, ...(lists.forums[search ? cardForumId(row) || '' : fid || ''] || [])]
    const text = (row.textContent || '').toLocaleLowerCase()
    const matched = words.some(word => text.includes(word))
    row.classList.toggle('sht-keyword-hidden', matched)
    if (!search) row.querySelector('.imagePreviewRow')?.classList.toggle('sht-keyword-hidden', matched)
  })
}
export function makeKeywordControl(nav = false) {
  const box = document.createElement('span'); box.className = 'keyword-filter-container'
  const input = document.createElement('input'); input.type = 'text'; input.placeholder = '添加全站关键词...'; input.title = '多个关键词可用空格或逗号分隔'
  const add = () => { if (addKeywords(input.value).length) input.value = '' }
  const button = document.createElement('button'); button.type = 'button'; button.textContent = '添加'; button.title = '添加到全站关键词'; button.addEventListener('click', add)
  const manage = document.createElement('button'); manage.type = 'button'; manage.textContent = '管理'; manage.title = '管理全站和板块关键词'; manage.addEventListener('click', () => window.dispatchEvent(new Event('sht:keyword-panel')))
  input.addEventListener('keydown', event => {
    // WebKit can clear isComposing before the Enter that confirms a candidate.
    if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return
    event.preventDefault()
    add()
  })
  box.append(input, button, manage)
  if (nav) box.classList.add('sht-keyword-nav')
  return box
}
