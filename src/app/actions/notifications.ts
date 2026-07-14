"use server"

import connectToDatabase from '@/lib/mongodb/mongoose';
import NotificationModel from '@/server/models/Notification';
import { logErrorTrace } from '@/shared/observability/error-trace';

export async function getNotifications() {
  try {
    await connectToDatabase();
    const data = await NotificationModel.find({ is_read: false })
      .sort({ created_at: -1 })
      .limit(10)
      .lean();

    const serializedData = (data || []).map(doc => ({
      ...doc,
      _id: doc._id.toString()
    }));

    return serializedData;
  } catch (error) {
    logErrorTrace('getNotifications unexpected error', error)
    return []
  }
}

export async function markNotificationAsRead(id: string) {
  try {
    await connectToDatabase();
    await NotificationModel.updateOne({ id }, { $set: { is_read: true } });
    return { success: true };
  } catch (error) {
    logErrorTrace('Failed to mark notification as read', error)
    return { success: false }
  }
}

export async function clearAllNotifications() {
  try {
    await connectToDatabase();
    await NotificationModel.updateMany({ is_read: false }, { $set: { is_read: true } });
    return { success: true };
  } catch (error) {
    logErrorTrace('Failed to clear all notifications', error)
    return { success: false }
  }
}
