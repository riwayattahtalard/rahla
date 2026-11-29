// Exact alarms (Android 12+): see android/…/ExactAlarmsModule.kt. Elsewhere,
// or in a build without the module, alarms count as exact.
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

const native = Platform.OS === 'android' ? requireOptionalNativeModule('ExactAlarms') : null;

export const canScheduleExactAlarms = () => (native ? native.canScheduleExactAlarms() : true);
export const openExactAlarmSettings = () => native?.openSettings();

/**
 * Redraws the home-screen widgets at `date` (one pending alarm, replaced at
 * each call; never wakes the phone). `only`: a widget name, or all of them.
 */
export const scheduleWidgetRefresh = (date, only = null) => native?.scheduleWidgetRefresh?.(date.getTime(), only);
