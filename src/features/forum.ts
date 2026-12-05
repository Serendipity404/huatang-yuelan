export function forumIdFromHref(href: string): string | null {
  if (!href) return null
  const friendly = href.match(/(?:^|\/)forum-(\d+)-\d+\.html(?:[?#]|$)/)
  if (friendly) return friendly[1]
  try {
    const url = new URL(href, location.href)
    return url.searchParams.get('mod') === 'forumdisplay' && /^\d+$/.test(url.searchParams.get('fid') || '') ? url.searchParams.get('fid') : null
  } catch { return null }
}
export function currentForumId(): string | null { return forumIdFromHref(location.href) }
export function cardForumId(card: Element): string | null {
  const cached = (card as HTMLElement).dataset?.shtForumId
  if (cached && /^\d+$/.test(cached)) return cached
  const link = card.querySelector<HTMLAnchorElement>('a[href*="forum-"],a[href*="mod=forumdisplay"]')
  return forumIdFromHref(link?.getAttribute('href') || '')
}
