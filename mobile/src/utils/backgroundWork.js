// Phones whose battery saver stops closed apps: prayer reminders and widgets
// then wait until the app is opened. Pure (unit-tested).
const XIAOMI = ['xiaomi', 'redmi', 'poco'];
const STRICT = [...XIAOMI, 'huawei', 'honor', 'oppo', 'realme', 'vivo', 'oneplus', 'samsung'];

/**
 * Which settings to offer, or null. Android can't tell whether Xiaomi's
 * "Autostart" is on, so it is offered until the user closes the card.
 */
export function backgroundHelp(info) {
  const brand = (info?.manufacturer || '').toLowerCase();
  if (!STRICT.includes(brand)) return null;
  const autostart = XIAOMI.includes(brand);
  const battery = !info.batteryUnrestricted;
  return autostart || battery ? { autostart, battery } : null;
}
