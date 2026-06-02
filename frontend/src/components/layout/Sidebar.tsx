"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import type { Session } from "next-auth"
import {
  LogOut,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from "lucide-react"
import { signOut } from "next-auth/react"

import { Avatar, AvatarFallback, AvatarImage, Button, ScrollArea, Separator } from "@/components/ui"
import { APP_CONFIG, ROUTES } from "@/shared/config/constants"
import { cn } from "@/shared/utils/cn"
import { getInitials } from "@/shared/utils/person"
import { sidebarItems, type NavItem } from "@/components/layout/sidebar-config"

interface SidebarProps {
  user?: Session["user"]
}

export function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isCollapsed, setIsCollapsed] = React.useState(false)

  const userName = user?.name ?? "User"
  const userEmail = user?.email ?? ""
  const currentHref = React.useMemo(() => {
    const queryString = searchParams.toString()
    return queryString ? `${pathname}?${queryString}` : pathname
  }, [pathname, searchParams])

  const isItemActive = (item: NavItem) => {
    if (matchesRoute(pathname, item.href, currentHref)) return true
    if (item.items?.some((subItem) => matchesRoute(pathname, subItem.href, currentHref))) return true
    return false
  }

  const isItemOpenByRoute = (item: NavItem) =>
    Boolean(item.items?.some((subItem) => matchesRoute(pathname, subItem.href, currentHref)))

  return (
    <div
      className={cn(
        "relative flex flex-col border-r bg-card transition-all duration-300 ease-in-out",
        isCollapsed ? "w-16" : "w-64"
      )}
    >
      <SidebarHeader isCollapsed={isCollapsed} />

      <Separator />

      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="flex flex-col gap-1">
          {sidebarItems.map((item) => (
            <SidebarNavItem
              key={item.title}
              item={item}
              pathname={pathname}
              currentHref={currentHref}
              isCollapsed={isCollapsed}
              isActive={isItemActive(item)}
              defaultOpen={isItemOpenByRoute(item)}
              onCollapsedOpen={() => setIsCollapsed(false)}
            />
          ))}
        </nav>
      </ScrollArea>

      <Separator />

      <SidebarFooter
        user={user}
        isCollapsed={isCollapsed}
        userName={userName}
        userEmail={userEmail}
      />

      <CollapseToggle
        isCollapsed={isCollapsed}
        onToggle={() => setIsCollapsed(!isCollapsed)}
      />
    </div>
  )
}

function getHrefPath(href: string) {
  return href.split("?")[0] || href
}

function matchesRoute(pathname: string, href: string, currentHref = pathname) {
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

function SidebarHeader({ isCollapsed }: { isCollapsed: boolean }) {
  return (
    <div className="flex h-16 items-center justify-between px-4">
      {!isCollapsed && (
        <div className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-lg shadow-primary/20">
            <Sparkles className="h-5 w-5" />
          </div>
          <span>{APP_CONFIG.NAME}</span>
        </div>
      )}
      {isCollapsed && (
        <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-lg shadow-primary/20">
          <Sparkles className="h-5 w-5" />
        </div>
      )}
    </div>
  )
}

function SidebarNavItem({
  item,
  pathname,
  currentHref,
  isCollapsed,
  isActive,
  defaultOpen,
  onCollapsedOpen,
}: {
  item: NavItem
  pathname: string
  currentHref: string
  isCollapsed: boolean
  isActive: boolean
  defaultOpen: boolean
  onCollapsedOpen: () => void
}) {
  const hasChildren = Boolean(item.items?.length)
  const showArrow = item.showArrow !== false
  const submenuId = React.useId()
  const detailsRef = React.useRef<HTMLDetailsElement>(null)

  React.useEffect(() => {
    if (!detailsRef.current) {
      return
    }

    if (isCollapsed) {
      detailsRef.current.open = false
      return
    }

    if (defaultOpen) {
      detailsRef.current.open = true
    }
  }, [defaultOpen, isCollapsed])

  return (
    <div className="flex flex-col gap-1">
      {hasChildren ? (
        <details ref={detailsRef} className="group/nav-item">
          <summary
            aria-controls={submenuId}
            className={cn(
              "flex h-8 w-full cursor-pointer list-none items-center justify-start gap-3 rounded-lg px-2.5 text-sm font-medium outline-none transition-all duration-200 hover:bg-muted hover:text-foreground focus-visible:border focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden",
              isActive && "bg-secondary font-semibold text-secondary-foreground shadow-sm",
              isCollapsed && "justify-center px-0"
            )}
            onClick={(event) => {
              if (!isCollapsed) {
                return
              }

              event.preventDefault()
              onCollapsedOpen()
            }}
            title={isCollapsed ? item.title : undefined}
          >
            <item.icon className={cn("h-5 w-5", isActive ? "text-primary" : "text-muted-foreground")} />
            {!isCollapsed && (
              <>
                <span className="flex-1 text-left">{item.title}</span>
                {showArrow && (
                  <ChevronDown className="h-4 w-4 transition-transform duration-200 group-open/nav-item:rotate-180" />
                )}
              </>
            )}
          </summary>

          {!isCollapsed && (
            <div
              id={submenuId}
              className="mt-1 ml-9 flex flex-col gap-1 border-l pl-2"
            >
              {item.items?.map((subItem) => {
                const isSubItemActive = matchesRoute(pathname, subItem.href, currentHref)

                return (
                  <Link key={subItem.href} href={subItem.href}>
                    <Button
                      variant={isSubItemActive ? "secondary" : "ghost"}
                      size="sm"
                      className={cn(
                        "h-8 w-full justify-start gap-3 text-sm",
                        isSubItemActive && "bg-secondary font-medium text-secondary-foreground"
                      )}
                    >
                      <subItem.icon className={cn("h-4 w-4", isSubItemActive ? "text-primary" : "text-muted-foreground")} />
                      <span>{subItem.title}</span>
                    </Button>
                  </Link>
                )
              })}
            </div>
          )}
        </details>
      ) : (
        <Link href={item.href}>
          <Button
            variant={isActive ? "secondary" : "ghost"}
            className={cn(
              "w-full justify-start gap-3 transition-all duration-200",
              isActive && "bg-secondary font-semibold text-secondary-foreground shadow-sm",
              isCollapsed && "justify-center px-0"
            )}
            title={isCollapsed ? item.title : undefined}
          >
            <item.icon className={cn("h-5 w-5", isActive ? "text-primary" : "text-muted-foreground")} />
            {!isCollapsed && <span>{item.title}</span>}
          </Button>
        </Link>
      )}

    </div>
  )
}

function SidebarFooter({
  user,
  isCollapsed,
  userName,
  userEmail,
}: {
  user?: Session["user"]
  isCollapsed: boolean
  userName: string
  userEmail: string
}) {
  const signOutButton = (
    <Button
      variant="ghost"
      size="icon"
      className="h-8 w-8 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
      onClick={() => signOut()}
      title="Sign out"
    >
      <LogOut className="h-4 w-4" />
    </Button>
  )

  return (
    <div className="p-3">
      {user ? (
        <div
          className={cn(
            "flex items-center gap-3 rounded-lg px-2 py-2 transition-all hover:bg-muted/50",
            isCollapsed ? "justify-center px-0" : "justify-between"
          )}
        >
          <div className="flex items-center gap-3 overflow-hidden">
            <Avatar className="h-8 w-8 shrink-0 border shadow-sm">
              <AvatarImage src={user.image ?? undefined} alt={userName} />
              <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">
                {getInitials(userName)}
              </AvatarFallback>
            </Avatar>
            {!isCollapsed && (
              <div className="min-w-0 flex flex-col items-start overflow-hidden text-left">
                <span className="mb-1 w-full truncate text-sm font-semibold leading-none">{userName}</span>
                <span className="w-full truncate text-[11px] leading-none text-muted-foreground">{userEmail}</span>
              </div>
            )}
          </div>
          {!isCollapsed && signOutButton}
        </div>
      ) : (
        <Button
          variant="ghost"
          className={cn("w-full justify-start gap-3", isCollapsed && "justify-center px-0")}
          asChild
        >
          <Link href={ROUTES.LOGIN}>
            <LogOut className="h-5 w-5" />
            {!isCollapsed && <span>Sign In</span>}
          </Link>
        </Button>
      )}
      {isCollapsed && user && <div className="mt-2 flex justify-center">{signOutButton}</div>}
    </div>
  )
}

function CollapseToggle({ isCollapsed, onToggle }: { isCollapsed: boolean; onToggle: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="absolute -right-3 top-20 z-10 h-6 w-6 rounded-full border bg-background shadow-md hover:bg-muted"
      onClick={onToggle}
    >
      {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
    </Button>
  )
}
