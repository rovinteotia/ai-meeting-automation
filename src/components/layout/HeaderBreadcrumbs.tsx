"use client"

import { usePathname, useSearchParams } from "next/navigation"
import { ChevronRight } from "lucide-react"
import Link from "next/link"
import { sidebarItems } from "@/components/layout/sidebar-config"
import { useBreadcrumbStore } from "@/shared/store/breadcrumb-store"

export function HeaderBreadcrumbs() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const overrides = useBreadcrumbStore((state) => state.overrides)

  const getBreadcrumbs = () => {
    if (pathname === "/" || pathname === "/dashboard") return [{ title: "Home", href: "/" }]

    const paths = pathname.split("/").filter(Boolean)

    for (const item of sidebarItems) {
      if (item.href.split("?")[0] === pathname) {
        if (pathname === "/onedrive/folder" && searchParams.get("folder")) {
          const folderOverride = overrides["/onedrive/folder"]
          if (folderOverride) {
            return [
              { title: item.title, href: item.href },
              { title: folderOverride, href: pathname + "?" + searchParams.toString() },
            ]
          }
        }
        return [{ title: item.title, href: item.href }]
      }

      if (item.items) {
        for (const subItem of item.items) {
          if (subItem.href.split("?")[0] === pathname) {
            if (pathname === "/onedrive/folder" && searchParams.get("folder")) {
              const folderOverride = overrides["/onedrive/folder"]
              if (folderOverride) {
                return [
                  { title: item.title, href: item.href },
                  { title: subItem.title, href: subItem.href },
                  { title: folderOverride, href: pathname + "?" + searchParams.toString() },
                ]
              }
            }
            return [
              { title: item.title, href: item.href },
              { title: subItem.title, href: subItem.href },
            ]
          }
        }
      }
    }

    return paths.map((p, index) => {
      const currentPath = "/" + paths.slice(0, index + 1).join("/")
      const title = p.charAt(0).toUpperCase() + p.slice(1).replace(/-/g, " ")
      return { title: overrides[currentPath] || title, href: currentPath }
    })
  }

  const breadcrumbs = getBreadcrumbs()

  return (
    <nav className="flex items-center space-x-1.5 text-sm font-medium">
      {breadcrumbs.map((crumb, index) => {
        const isLast = index === breadcrumbs.length - 1

        return (
          <span key={crumb.title + index} className="flex items-center gap-1.5">
            {index > 0 && <ChevronRight className="h-4 w-4 text-muted-foreground/60" />}
            {isLast ? (
              <span className="text-primary font-semibold tracking-tight">{crumb.title}</span>
            ) : (
              <Link
                href={crumb.href}
                className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              >
                {crumb.title}
              </Link>
            )}
          </span>
        )
      })}
    </nav>
  )
}
