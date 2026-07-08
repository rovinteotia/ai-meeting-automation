"use client"

import { useState, useEffect } from "react"
import { getNotifications, markNotificationAsRead, clearAllNotifications } from "@/app/actions/notifications"

export interface WorkspaceNotification {
  id: string
  title: string
  message: string
  created_at: string
  is_read: boolean
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<WorkspaceNotification[]>([])

  useEffect(() => {
    // Fetch once on mount — no polling interval needed
    getNotifications()
      .then(setNotifications)
      .catch(() => setNotifications([]))
  }, [])

  const markAsRead = async (id: string) => {
    // Optimistic update
    setNotifications((prev) => prev.filter((n) => n.id !== id))
    await markNotificationAsRead(id)
  }

  const clearAll = async () => {
    setNotifications([])
    await clearAllNotifications()
  }

  return { notifications, markAsRead, clearAll }
}
