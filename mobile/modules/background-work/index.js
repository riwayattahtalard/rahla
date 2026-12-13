// Widgets that stay right while the app is closed (Android): see
// android/…/WidgetRefresh.kt. A no-op elsewhere, or in a build without it.
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

const native = Platform.OS === 'android' ? requireOptionalNativeModule('BackgroundWork') : null;

/** Redraw the widgets at these dates. */
export const scheduleWidgetRefresh = (dates) => native?.scheduleWidgetRefresh(dates.map((d) => d.getTime()));
/** { manufacturer, batteryUnrestricted }, or null. */
export const getBackgroundInfo = () => native?.getInfo() ?? null;
export const openAutostartSettings = () => native?.openAutostartSettings();
export const openBatterySettings = () => native?.openBatterySettings();
