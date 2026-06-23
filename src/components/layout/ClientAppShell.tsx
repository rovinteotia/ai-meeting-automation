"use client"

import React, { useState } from "react"
import { Sidebar } from "./Sidebar"
import { Header } from "./Header"
import type { Session } from "next-auth"

interface ClientAppShellProps {
  children: React.ReactNode
  user?: Session["user"]
}

export function ClientAppShell({ children, user }: ClientAppShellProps) {
  const [isCollapsed, setIsCollapsed] = useState(false)

  return (
    <>
      <Sidebar user={user} isCollapsed={isCollapsed} onToggle={() => setIsCollapsed(!isCollapsed)} />
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-background">
        <Header isCollapsed={isCollapsed} onToggleSidebar={() => setIsCollapsed(!isCollapsed)} />
        <div className="flex-1 overflow-y-auto">
          <div className="container mx-auto max-w-[1400px] px-4 py-6 md:px-8">
            {children}
          </div>
        </div>
      </main>
    </>
  )
}
