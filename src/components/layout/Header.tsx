"use client"

import { Suspense } from "react"
import { PanelLeft, Bell, Check } from "lucide-react"
import { Button } from "@/components/ui"
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import { HeaderBreadcrumbs } from "@/components/layout/HeaderBreadcrumbs"
import { useNotifications } from "@/hooks/useNotifications"

interface HeaderProps {
  onToggleSidebar: () => void
}

export function Header({ onToggleSidebar }: HeaderProps) {
  const { notifications, markAsRead, clearAll } = useNotifications()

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

        {/* Suspense required for useSearchParams() inside HeaderBreadcrumbs */}
        <Suspense fallback={<div className="h-4 w-32 rounded bg-muted animate-pulse" />}>
          <HeaderBreadcrumbs />
        </Suspense>
      </div>

      <div className="flex items-center gap-3">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative h-9 w-9 rounded-full text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
            >
              <Bell className="h-5 w-5" />
              {notifications.length > 0 && (
                <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-destructive border-2 border-card" />
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-0 mr-4 mt-2">
            <div className="flex items-center justify-between px-4 py-2 border-b">
              <h4 className="font-semibold text-sm">Notifications</h4>
              <div className="flex items-center gap-2">
                {notifications.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={clearAll} className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground">
                    Clear all
                  </Button>
                )}
                <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">
                  {notifications.length} new
                </span>
              </div>
            </div>
            <div className="max-h-[300px] overflow-y-auto no-scrollbar">
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  No new notifications
                </div>
              ) : (
                notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className="p-4 border-b last:border-b-0 hover:bg-muted/50 transition-colors"
                  >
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
                        className="h-6 w-6 shrink-0 text-muted-foreground hover:text-primary"
                        onClick={() => markAsRead(notif.id)}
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
