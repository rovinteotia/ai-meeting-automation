"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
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
  const [isCollapsed, setIsCollapsed] = React.useState(false)
  const [manuallyOpenItems, setManuallyOpenItems] = React.useState<string[]>([])

  const userName = user?.name ?? "User"
  const userEmail = user?.email ?? ""

  const routeDrivenOpenItems = React.useMemo(
    () =>
      sidebarItems
        .filter((item) => item.items?.some((subItem) => pathname === subItem.href))
        .map((item) => item.title),
    [pathname]
  )

  const openItems = React.useMemo(
    () => Array.from(new Set([...manuallyOpenItems, ...routeDrivenOpenItems])),
    [manuallyOpenItems, routeDrivenOpenItems]
  )

  const toggleItem = (title: string) => {
    if (isCollapsed) {
      setIsCollapsed(false)
      setManuallyOpenItems([title])
      return
    }

    setManuallyOpenItems((prev) =>
      prev.includes(title) ? prev.filter((item) => item !== title) : [...prev, title]
    )
  }

  const isItemActive = (item: NavItem) => {
    if (matchesRoute(pathname, item.href)) return true
    if (item.items?.some((subItem) => matchesRoute(pathname, subItem.href))) return true
    return false
  }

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
              isCollapsed={isCollapsed}
              isOpen={openItems.includes(item.title)}
              isActive={isItemActive(item)}
              onToggle={() => toggleItem(item.title)}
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

function matchesRoute(pathname: string, href: string) {
  if (pathname === href) return true

  if (href === "/") {
    return false
  }

  return pathname.startsWith(`${href}/`)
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
  isCollapsed,
  isOpen,
  isActive,
  onToggle,
}: {
  item: NavItem
  pathname: string
  isCollapsed: boolean
  isOpen: boolean
  isActive: boolean
  onToggle: () => void
}) {
  const hasChildren = Boolean(item.items?.length)
  const showArrow = item.showArrow !== false

  return (
    <div className="flex flex-col gap-1">
      {hasChildren ? (
        <Button
          variant={isActive ? "secondary" : "ghost"}
          className={cn(
            "w-full justify-start gap-3 transition-all duration-200",
            isActive && !isOpen && "bg-secondary font-semibold text-secondary-foreground shadow-sm",
            isCollapsed && "justify-center px-0"
          )}
          onClick={onToggle}
          title={isCollapsed ? item.title : undefined}
        >
          <item.icon className={cn("h-5 w-5", isActive ? "text-primary" : "text-muted-foreground")} />
          {!isCollapsed && (
            <>
              <span className="flex-1 text-left">{item.title}</span>
              {showArrow && (
                <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", isOpen && "rotate-180")} />
              )}
            </>
          )}
        </Button>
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

      {hasChildren && isOpen && !isCollapsed && (
        <div className="ml-9 flex flex-col gap-1 border-l pl-2 animate-in slide-in-from-left-1 duration-200">
          {item.items?.map((subItem) => (
            <Link key={subItem.href} href={subItem.href}>
              <Button
                variant={pathname === subItem.href ? "secondary" : "ghost"}
                size="sm"
                className={cn(
                  "h-8 w-full justify-start gap-3 text-sm",
                  pathname === subItem.href && "bg-secondary font-medium text-secondary-foreground"
                )}
              >
                <subItem.icon className={cn("h-4 w-4", pathname === subItem.href ? "text-primary" : "text-muted-foreground")} />
                <span>{subItem.title}</span>
              </Button>
            </Link>
          ))}
        </div>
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
