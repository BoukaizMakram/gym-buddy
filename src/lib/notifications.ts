import { LocalNotifications, ScheduleOptions, PendingResult } from '@capacitor/local-notifications';

// Notification IDs
const WORKOUT_REMINDER_BASE_ID = 1000;

// Days of the week mapping
const DAYS_MAP: Record<string, number> = {
  sunday: 1,
  monday: 2,
  tuesday: 3,
  wednesday: 4,
  thursday: 5,
  friday: 6,
  saturday: 7,
};

// Initialize notifications - request permissions
export async function initNotifications(): Promise<boolean> {
  try {
    const { display } = await LocalNotifications.checkPermissions();

    if (display === 'prompt' || display === 'prompt-with-rationale') {
      const { display: newStatus } = await LocalNotifications.requestPermissions();
      return newStatus === 'granted';
    }

    return display === 'granted';
  } catch (error) {
    console.error('Error initializing notifications:', error);
    return false;
  }
}

// Schedule workout reminders
export async function scheduleWorkoutReminders(
  enabled: boolean,
  reminderTime: string, // HH:mm format
  reminderDays: string[] // ['monday', 'wednesday', 'friday']
): Promise<void> {
  try {
    // First, cancel all existing workout reminders
    await cancelWorkoutReminders();

    if (!enabled || reminderDays.length === 0) {
      console.log('Workout reminders disabled or no days selected');
      return;
    }

    // Check permissions
    const hasPermission = await initNotifications();
    if (!hasPermission) {
      console.log('Notification permission not granted');
      return;
    }

    // Parse time
    const [hours, minutes] = reminderTime.split(':').map(Number);

    // Create notifications for each selected day
    const notifications: ScheduleOptions['notifications'] = reminderDays.map((day, index) => {
      const dayOfWeek = DAYS_MAP[day.toLowerCase()];
      if (!dayOfWeek) {
        console.warn(`Invalid day: ${day}`);
        return null;
      }

      return {
        id: WORKOUT_REMINDER_BASE_ID + index,
        title: 'Time to Work Out!',
        body: getMotivationalMessage(),
        schedule: {
          on: {
            weekday: dayOfWeek,
            hour: hours,
            minute: minutes,
          },
          allowWhileIdle: true,
        },
        sound: 'default',
        smallIcon: 'ic_stat_notification',
        largeIcon: 'ic_stat_notification',
        actionTypeId: 'WORKOUT_REMINDER',
      };
    }).filter(Boolean) as ScheduleOptions['notifications'];

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
      console.log(`Scheduled ${notifications.length} workout reminders`);
    }
  } catch (error) {
    console.error('Error scheduling workout reminders:', error);
  }
}

// Cancel all workout reminders
export async function cancelWorkoutReminders(): Promise<void> {
  try {
    const pending = await LocalNotifications.getPending();

    const workoutReminderIds = pending.notifications
      .filter(n => n.id >= WORKOUT_REMINDER_BASE_ID && n.id < WORKOUT_REMINDER_BASE_ID + 10)
      .map(n => ({ id: n.id }));

    if (workoutReminderIds.length > 0) {
      await LocalNotifications.cancel({ notifications: workoutReminderIds });
      console.log(`Cancelled ${workoutReminderIds.length} workout reminders`);
    }
  } catch (error) {
    console.error('Error cancelling workout reminders:', error);
  }
}

// Get pending notifications
export async function getPendingNotifications(): Promise<PendingResult> {
  try {
    return await LocalNotifications.getPending();
  } catch (error) {
    console.error('Error getting pending notifications:', error);
    return { notifications: [] };
  }
}

// Motivational messages for workout reminders
function getMotivationalMessage(): string {
  const messages = [
    "Your muscles are waiting! Let's get moving.",
    "Time to crush your goals. Your future self will thank you!",
    "No excuses today. Every rep counts!",
    "Ready to get stronger? Let's do this!",
    "Your workout is calling. Answer it!",
    "Small steps lead to big gains. Start now!",
    "Champions train even when they don't feel like it.",
    "Your body can do it. Convince your mind!",
    "Sweat now, shine later. Let's go!",
    "Today's workout is tomorrow's strength.",
  ];

  return messages[Math.floor(Math.random() * messages.length)];
}

// Send a test notification
export async function sendTestNotification(): Promise<void> {
  try {
    const hasPermission = await initNotifications();
    if (!hasPermission) {
      console.log('Notification permission not granted');
      return;
    }

    await LocalNotifications.schedule({
      notifications: [
        {
          id: 9999,
          title: 'Test Notification',
          body: 'Workout reminders are working!',
          schedule: { at: new Date(Date.now() + 1000) }, // 1 second from now
          sound: 'default',
          smallIcon: 'ic_stat_notification',
          largeIcon: 'ic_stat_notification',
        },
      ],
    });
  } catch (error) {
    console.error('Error sending test notification:', error);
  }
}

// Add notification listeners
export function addNotificationListeners(
  onNotificationReceived?: (notification: any) => void,
  onNotificationActionPerformed?: (notification: any) => void
): void {
  LocalNotifications.addListener('localNotificationReceived', (notification) => {
    console.log('Notification received:', notification);
    onNotificationReceived?.(notification);
  });

  LocalNotifications.addListener('localNotificationActionPerformed', (notification) => {
    console.log('Notification action performed:', notification);
    onNotificationActionPerformed?.(notification);
  });
}

// Remove notification listeners
export function removeNotificationListeners(): void {
  LocalNotifications.removeAllListeners();
}
