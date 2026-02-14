import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import {
  doc,
  updateDoc,
  collection,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db, getCurrentUser } from './firebase';

// ── Configuration ────────────────────────────────────────────────────

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// ── Types ────────────────────────────────────────────────────────────

export interface NotificationPayload {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export type NotificationCategory =
  | 'task_assigned'
  | 'task_due'
  | 'mention'
  | 'chat_message'
  | 'status_change'
  | 'member_added';

interface NotificationAction {
  identifier: string;
  buttonTitle: string;
  isDestructive?: boolean;
  isAuthenticationRequired?: boolean;
}

// ── Permission & Registration ────────────────────────────────────────

/**
 * Request push notification permissions and register the device token
 * with Firebase. Returns the Expo push token or null if permission denied.
 */
export async function registerForPushNotifications(): Promise<string | null> {
  if (!Device.isDevice) {
    console.warn('[Notifications] Push notifications require a physical device');
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.warn('[Notifications] Permission not granted');
    return null;
  }

  // Get the Expo push token
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  const tokenData = await Notifications.getExpoPushTokenAsync({
    projectId,
  });
  const pushToken = tokenData.data;

  // Store the token in the user's Firestore document
  const user = getCurrentUser();
  if (user) {
    const userRef = doc(db, 'users', user.uid);
    await updateDoc(userRef, { pushToken });
  }

  // Configure Android notification channel
  if (Platform.OS === 'android') {
    await setupAndroidChannels();
  }

  return pushToken;
}

// ── Android Channels ─────────────────────────────────────────────────

async function setupAndroidChannels(): Promise<void> {
  await Notifications.setNotificationChannelAsync('tasks', {
    name: 'Task Updates',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#6366F1',
    sound: 'notification.wav',
  });

  await Notifications.setNotificationChannelAsync('chat', {
    name: 'Chat Messages',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 150],
    lightColor: '#6366F1',
    sound: 'notification.wav',
  });

  await Notifications.setNotificationChannelAsync('reminders', {
    name: 'Reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 200, 100, 200],
    lightColor: '#F59E0B',
  });
}

// ── Notification Categories (Interactive) ────────────────────────────

export async function registerNotificationCategories(): Promise<void> {
  await Notifications.setNotificationCategoryAsync('TASK_ASSIGNED', [
    {
      identifier: 'VIEW_TASK',
      buttonTitle: 'View Task',
      isAuthenticationRequired: false,
    },
    {
      identifier: 'MARK_DONE',
      buttonTitle: 'Mark as Done',
      isAuthenticationRequired: true,
    },
  ]);

  await Notifications.setNotificationCategoryAsync('CHAT_MESSAGE', [
    {
      identifier: 'REPLY',
      buttonTitle: 'Reply',
      isAuthenticationRequired: true,
      textInput: {
        submitButtonTitle: 'Send',
        placeholder: 'Type a reply...',
      },
    },
  ]);
}

// ── Local Notifications ──────────────────────────────────────────────

/**
 * Schedule a local notification immediately.
 */
export async function sendLocalNotification(payload: NotificationPayload): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    content: {
      title: payload.title,
      body: payload.body,
      data: payload.data ?? {},
      sound: 'notification.wav',
    },
    trigger: null, // Immediate delivery
  });
}

/**
 * Schedule a reminder notification for a task due date.
 */
export async function scheduleDueDateReminder(
  taskId: string,
  taskTitle: string,
  dueDate: Date,
  minutesBefore: number = 30
): Promise<string> {
  const triggerDate = new Date(dueDate.getTime() - minutesBefore * 60 * 1000);

  // Don't schedule if the reminder time has already passed
  if (triggerDate <= new Date()) {
    console.warn('[Notifications] Reminder time has already passed');
    return '';
  }

  return Notifications.scheduleNotificationAsync({
    content: {
      title: 'Task Due Soon',
      body: `"${taskTitle}" is due in ${minutesBefore} minutes`,
      data: { taskId, type: 'task_due' },
      sound: 'notification.wav',
      categoryIdentifier: 'TASK_ASSIGNED',
    },
    trigger: {
      date: triggerDate,
      channelId: 'reminders',
    },
  });
}

/**
 * Cancel a previously scheduled notification.
 */
export async function cancelNotification(notificationId: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

/**
 * Cancel all scheduled notifications.
 */
export async function cancelAllNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

// ── Notification Listeners ───────────────────────────────────────────

/**
 * Register a listener for when a notification is received while the app is foregrounded.
 */
export function onNotificationReceived(
  callback: (notification: Notifications.Notification) => void
): Notifications.Subscription {
  return Notifications.addNotificationReceivedListener(callback);
}

/**
 * Register a listener for when the user taps on a notification.
 */
export function onNotificationResponse(
  callback: (response: Notifications.NotificationResponse) => void
): Notifications.Subscription {
  return Notifications.addNotificationResponseReceivedListener(callback);
}

// ── In-App Notification Storage ──────────────────────────────────────

/**
 * Write an in-app notification to the user's Firestore subcollection.
 * These are displayed in the app's notification center.
 */
export async function createInAppNotification(
  recipientId: string,
  category: NotificationCategory,
  title: string,
  body: string,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  const notificationsRef = collection(db, 'users', recipientId, 'notifications');

  await addDoc(notificationsRef, {
    category,
    title,
    body,
    metadata,
    isRead: false,
    createdAt: serverTimestamp(),
  });
}

// ── Badge Management ─────────────────────────────────────────────────

export async function setBadgeCount(count: number): Promise<void> {
  await Notifications.setBadgeCountAsync(count);
}

export async function clearBadge(): Promise<void> {
  await Notifications.setBadgeCountAsync(0);
}
