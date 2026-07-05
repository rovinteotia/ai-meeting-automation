"use client"

import React from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { PanelLeft, Bell, ChevronRight } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui"
import { sidebarItems } from "./sidebar-config"
import { useBreadcrumbStore } from "@/shared/store/breadcrumb-store"

import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import { Check } from "lucide-react"
import { getNotifications, markNotificationAsRead } from "@/app/actions/notifications"

interface WorkspaceNotification {
  id: string;
  title: string;
  message: string;
  created_at: string;
  is_read: boolean;
}

interface HeaderProps {
  onToggleSidebar: () => void
}

export function Header({ onToggleSidebar }: HeaderProps) {
  const pathname = usePathname()
  const overrides = useBreadcrumbStore((state) => state.overrides)
  const searchParams = useSearchParams()
  
  const [notifications, setNotifications] = React.useState<WorkspaceNotification[]>([])

  React.useEffect(() => {
    // Initial fetch
    getNotifications()
      .then(setNotifications)
      .catch((err) => {
        console.error("Failed to fetch notifications on load:", err)
        setNotifications([])
      })
    
    // Poll every 5 minutes just in case
    const interval = setInterval(() => {
      getNotifications()
        .then(setNotifications)
        .catch((err) => console.error("Failed to fetch notifications on interval:", err))
    }, 5 * 60 * 1000)
    
    return () => clearInterval(interval)
  }, [])

  const handleMarkAsRead = async (id: string) => {
    // Optimistic update
    setNotifications(prev => prev.filter(n => n.id !== id))
    await markNotificationAsRead(id)
  }

  // Dynamic breadcrumb generation
  const getBreadcrumbs = () => {
    if (pathname === "/" || pathname === "/dashboard") return ["Home"]
    
    const paths = pathname.split('/').filter(Boolean)
    
    // Check if path matches a sidebar item
    for (const item of sidebarItems) {
      if (item.href.split('?')[0] === pathname) {
        // If we are in OneDrive and a specific folder is selected via search params, append it
        if (pathname === "/onedrive/folder" && searchParams.get("folder")) {
          const folderOverride = overrides["/onedrive/folder"]
          if (folderOverride) {
            return [
              { title: item.title, href: item.href },
              { title: folderOverride, href: pathname + "?" + searchParams.toString() }
            ]
          }
        }
        
        return [{ title: item.title, href: item.href }]
      }
      if (item.items) {
        for (const subItem of item.items) {
          if (subItem.href.split('?')[0] === pathname) {
            if (pathname === "/onedrive/folder" && searchParams.get("folder")) {
               const folderOverride = overrides["/onedrive/folder"]
               if (folderOverride) {
                 return [
                   { title: item.title, href: item.href },
                   { title: subItem.title, href: subItem.href },
                   { title: folderOverride, href: pathname + "?" + searchParams.toString() }
                 ]
               }
            }
            
            return [
              { title: item.title, href: item.href },
              { title: subItem.title, href: subItem.href }
            ]
          }
        }
      }
    }
    
    // Fallback: capitalize segments and replace dashes
    return paths.map((p, index) => {
      const currentPath = "/" + paths.slice(0, index + 1).join("/")
      const title = p.charAt(0).toUpperCase() + p.slice(1).replace(/-/g, ' ')
      return {
        title: overrides[currentPath] || title,
        href: currentPath
      }
    })
  }

  const breadcrumbs = getBreadcrumbs()

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b bg-card px-4 transition-all duration-300">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleSidebar}
          className="h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-lg transition-colors"
          aria-label="Toggle Sidebar"
        >
          <PanelLeft className="h-5 w-5" />
        </Button>
        
        <nav className="flex items-center space-x-1.5 text-sm font-medium">
          {breadcrumbs.map((crumb, index) => {
            const isLast = index === breadcrumbs.length - 1
            const crumbTitle = typeof crumb === 'string' ? crumb : crumb.title
            const href = typeof crumb === 'string' ? null : crumb.href

            return (
              <React.Fragment key={crumbTitle + index}>
                {index > 0 && <ChevronRight className="h-4 w-4 text-muted-foreground/60" />}
                {isLast || !href ? (
                  <span 
                    className={isLast 
                      ? "text-primary font-semibold tracking-tight" 
                      : "text-muted-foreground"}
                  >
                    {crumbTitle}
                  </span>
                ) : (
                  <Link 
                    href={href}
                    className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    {crumbTitle}
                  </Link>
                )}
              </React.Fragment>
            )
          })}
        </nav>
      </div>
      
      <div className="flex items-center gap-3">
        <Popover>
          <PopoverTrigger asChild>
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-9 w-9 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-full transition-colors relative"
            >
              <Bell className="h-5 w-5" />
              {notifications.length > 0 && (
                <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-destructive border-2 border-card"></span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-0 mr-4 mt-2">
            <div className="flex items-center justify-between px-4 py-2 border-b">
              <h4 className="font-semibold text-sm">Notifications</h4>
              <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">
                {notifications.length} new
              </span>
            </div>
            <div className="max-h-[300px] overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  No new notifications
                </div>
              ) : (
                notifications.map((notif) => (
                  <div key={notif.id} className="p-4 border-b last:border-b-0 hover:bg-muted/50 transition-colors">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <h5 className="font-medium text-sm leading-tight">{notif.title}</h5>
                        <p className="text-xs text-muted-foreground mt-1">{notif.message}</p>
                        <p className="text-[10px] text-muted-foreground/70 mt-2">
                          {new Date(notif.created_at).toLocaleString()}
                        </p>
                      </div>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-6 w-6 text-muted-foreground hover:text-primary shrink-0"
                        onClick={() => handleMarkAsRead(notif.id)}
                        title="Mark as read"
                      >
                        <Check className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </header>
  )
}
