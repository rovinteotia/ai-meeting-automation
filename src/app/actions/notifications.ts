"use server"

import { createClient } from '@supabase/supabase-js'
import { logErrorTrace } from '@/shared/observability/error-trace'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

// We use service role to bypass RLS for global notifications
const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { persistSession: false },
})

export async function getNotifications() {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('is_read', false)
      .order('created_at', { ascending: false })
      .limit(10)

    if (error) {
      // PGRST205 = table not found in schema cache — treat as empty until migration runs
      if ((error as { code?: string }).code === 'PGRST205') {
        return []
      }
      logErrorTrace('getNotifications failed', error)
      return []
    }
    return data || []
  } catch (error) {
    logErrorTrace('getNotifications unexpected error', error)
    return []
  }
}

export async function markNotificationAsRead(id: string) {
  try {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id)

    if (error) throw error
    return { success: true }
  } catch (error) {
    logErrorTrace('Failed to mark notification as read', error)
    return { success: false }
  }
}

export async function clearAllNotifications() {
  try {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('is_read', false)

    if (error) throw error
    return { success: true }
  } catch (error) {
    logErrorTrace('Failed to clear all notifications', error)
    return { success: false }
  }
}
