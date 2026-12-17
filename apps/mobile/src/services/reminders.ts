import * as Notifications from 'expo-notifications';

let handlerConfigured = false;

function configureHandler(): void {
  if (handlerConfigured) return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/**
 * One optional, local, quiet reminder per day. No remote push, no marketing,
 * no streak guilt. Returns an explicit failure when permission is denied.
 */
export async function scheduleDailyReminder(hour: number): Promise<{ ok: boolean; message?: string }> {
  try {
    const permission = await Notifications.requestPermissionsAsync();
    if (!permission.granted) return { ok: false, message: 'Permissão de notificações negada.' };
    configureHandler();
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'MIND',
        body: 'Um lembrete tranquilo: se quiser, aprenda algo novo hoje.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: Math.max(0, Math.min(23, Math.round(hour))),
        minute: 0,
      },
    });
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Falha ao agendar o lembrete.' };
  }
}

export async function cancelReminders(): Promise<{ ok: boolean; message?: string }> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Falha ao cancelar lembretes.' };
  }
}
