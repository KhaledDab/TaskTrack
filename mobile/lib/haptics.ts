import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

// Haptics are a nice-to-have: never let them throw, and skip them on web.
function run(effect: () => Promise<void>) {
  if (Platform.OS === 'web') return;
  try {
    void Promise.resolve(effect()).catch(() => {});
  } catch {
    // device without a haptic engine
  }
}

export const haptics = {
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
