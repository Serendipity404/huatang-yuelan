const friendlyForumPath = /\/forum-(\d+)-(\d+)\.html$/
const forumEntryParams = new Set(['mod', 'fid', 'page', 'mobile'])

function forumIdFromQuery(params: URLSearchParams): string | null {
  const fid = params.get('fid')
  return params.get('mod') === 'forumdisplay' && fid && /^\d+$/.test(fid) ? fid : null
}

function forumIdFromHref(href: string): string | null {
  if (!href) return null
  try {
    const url = new URL(href, location.href)
    return url.pathname.match(friendlyForumPath)?.[1] ?? forumIdFromQuery(url.searchParams)
  } catch { return null }
}

export function defaultForumSortUrl(href: string): URL | null {
  let url: URL
  try {
    url = new URL(href)
  } catch (error) {
    if (error instanceof TypeError) return null
    throw error
  }
  const params = url.searchParams
  // Let Discuz own explicit views, including filter parameters added by a site theme.
  for (const key of params.keys()) {
    if (!forumEntryParams.has(key)) return null
  }

  const friendly = url.pathname.match(friendlyForumPath)
  if (friendly) {
    url.pathname = '/forum.php'
    params.set('mod', 'forumdisplay')
    params.set('fid', friendly[1])
    params.set('page', friendly[2])
  } else if (url.pathname !== '/forum.php' || !forumIdFromQuery(params)) {
    return null
  }

  params.set('orderby', 'dateline')
  params.set('filter', 'author')
  return url
}

export function currentForumId(): string | null { return forumIdFromHref(location.href) }
export function cardForumId(card: Element): string | null {
  const cached = card.getAttribute('data-sht-forum-id')
  if (cached && /^\d+$/.test(cached)) return cached
  const link = card.querySelector<HTMLAnchorElement>('a[href*="forum-"],a[href*="mod=forumdisplay"]')
  return forumIdFromHref(link?.getAttribute('href') || '')
}
