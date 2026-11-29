// Web layout: on a wide window the tabs become a rail on the side and the
// screens keep a phone-to-tablet reading width, centred. Phones are unchanged.
import { Platform, useWindowDimensions } from 'react-native';

export const isWeb = Platform.OS === 'web';
export const WIDE = 900; // window width from which the rail replaces the tab bar
export const RAIL = 96; // the rail's width
export const COLUMN = 860; // the screens' maximum width

/** Style of a screen's container on the web: the centred column. */
export const WEB_COLUMN = isWeb ? { width: '100%', maxWidth: COLUMN, alignSelf: 'center' } : null;

/** True on the web when the window is wide enough for the rail. */
export function useWideWeb() {
  const { width } = useWindowDimensions();
  return isWeb && width >= WIDE;
}
