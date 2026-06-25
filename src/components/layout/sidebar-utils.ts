export function getHrefPath(href: string) {
  return href.split("?")[0] || href
}

export function matchesRoute(pathname: string, href: string, currentHref = pathname) {
  if (href.includes("?")) {
    return currentHref === href
  }

  const hrefPath = getHrefPath(href)

  if (pathname === hrefPath) return true

  if (hrefPath === "/") {
    return false
  }

  return pathname.startsWith(`${hrefPath}/`)
}
