"use client"

import * as React from "react"
import { Suspense } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import type { Session } from "next-auth"
import { LogOut } from "lucide-react"
import { signOut } from "next-auth/react"
import Image from "next/image"

import { Avatar, AvatarFallback, AvatarImage, Button, ScrollArea, Separator } from "@/components/ui"
import { APP_CONFIG, ROUTES } from "@/shared/config/constants"
import { cn } from "@/shared/utils/cn"
import { getInitials } from "@/shared/utils/person"
import { sidebarItems, type NavItem } from "@/components/layout/sidebar-config"
import { matchesRoute } from "./sidebar-utils"
import { SidebarNavItem } from "./SidebarNavItem"

interface SidebarProps {
  user?: Session["user"]
  isCollapsed: boolean
  onToggle: () => void
}

// Extracted into its own component so useSearchParams() is properly Suspense-wrapped
function SidebarNav({
  isCollapsed,
  onToggle,
}: {
  isCollapsed: boolean
  onToggle: () => void
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()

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
            onCollapsedOpen={onToggle}
          />
        ))}
      </nav>
    </ScrollArea>
  )
}

export function Sidebar({ user, isCollapsed, onToggle }: SidebarProps) {
  const userName = user?.name ?? "User"
  const userEmail = user?.email ?? ""

  return (
    <div
      className={cn(
        "relative flex flex-col border-r bg-card transition-all duration-300 ease-in-out",
        isCollapsed ? "w-16" : "w-64"
      )}
    >
      <SidebarHeader isCollapsed={isCollapsed} />

      <Separator />

      {/* Suspense boundary required for useSearchParams() inside SidebarNav */}
      <Suspense fallback={<div className="flex-1" />}>
        <SidebarNav isCollapsed={isCollapsed} onToggle={onToggle} />
      </Suspense>

      <Separator />

      <SidebarFooter
        user={user}
        isCollapsed={isCollapsed}
        userName={userName}
        userEmail={userEmail}
      />
    </div>
  )
}

function SidebarHeader({ isCollapsed }: { isCollapsed: boolean }) {
  return (
    <div className="flex h-16 items-center justify-between px-4">
      {!isCollapsed && (
        <div className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <div className="flex h-8 w-8 items-center justify-center overflow-hidden">
            <Image src="/logo.png" alt="Workspace.AI Logo" width={32} height={32} className="h-full w-full object-contain" />
          </div>
          <span>{APP_CONFIG.NAME}</span>
        </div>
      )}
      {isCollapsed && (
        <div className="mx-auto flex h-8 w-8 items-center justify-center overflow-hidden">
          <Image src="/logo.png" alt="Workspace.AI Logo" width={32} height={32} className="h-full w-full object-contain" />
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
