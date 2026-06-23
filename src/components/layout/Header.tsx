"use client"

import React from "react"
import { usePathname } from "next/navigation"
import { PanelLeft, Bell, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui"
import { sidebarItems } from "./sidebar-config"

interface HeaderProps {
  isCollapsed: boolean
  onToggleSidebar: () => void
}

export function Header({ isCollapsed, onToggleSidebar }: HeaderProps) {
  const pathname = usePathname()
  
  // Dynamic breadcrumb generation
  const getBreadcrumbs = () => {
    if (pathname === "/" || pathname === "/dashboard") return ["Home"]
    
    const paths = pathname.split('/').filter(Boolean)
    
    // Check if path matches a sidebar item
    for (const item of sidebarItems) {
      if (item.href === pathname) {
        return [item.title]
      }
      if (item.items) {
        for (const subItem of item.items) {
          if (subItem.href === pathname) {
            return [item.title, subItem.title]
          }
        }
      }
    }
    
    // Fallback: capitalize segments and replace dashes
    return paths.map(p => p.charAt(0).toUpperCase() + p.slice(1).replace(/-/g, ' '))
  }

  const breadcrumbs = getBreadcrumbs()

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b bg-card px-4 shadow-sm transition-all duration-300">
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
            return (
              <React.Fragment key={crumb}>
                {index > 0 && <ChevronRight className="h-4 w-4 text-muted-foreground/60" />}
                <span 
                  className={isLast 
                    ? "text-primary font-semibold tracking-tight" 
                    : "text-muted-foreground hover:text-foreground transition-colors cursor-pointer"}
                >
                  {crumb}
                </span>
              </React.Fragment>
            )
          })}
        </nav>
      </div>
      
      <div className="flex items-center gap-3">
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-9 w-9 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-full transition-colors relative"
        >
          <Bell className="h-5 w-5" />
          <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-destructive border-2 border-card"></span>
        </Button>
      </div>
    </header>
  )
}
