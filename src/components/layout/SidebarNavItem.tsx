import * as React from "react"
import Link from "next/link"
import { ChevronDown } from "lucide-react"

import { Button } from "@/components/ui"
import { cn } from "@/shared/utils/cn"
import type { NavItem } from "@/components/layout/sidebar-config"
import { matchesRoute } from "./sidebar-utils"

interface SidebarNavItemProps {
  item: NavItem
  pathname: string
  currentHref: string
  isCollapsed: boolean
  isActive: boolean
  defaultOpen: boolean
  onCollapsedOpen: () => void
}

export function SidebarNavItem({
  item,
  pathname,
  currentHref,
  isCollapsed,
  isActive,
  defaultOpen,
  onCollapsedOpen,
}: SidebarNavItemProps) {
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
