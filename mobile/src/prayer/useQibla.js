// The phone's heading and the Qibla bearing for the Qibla screens.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import * as Location from 'expo-location';
import { Magnetometer } from 'expo-sensors';
import { getPlace } from './settings';
import { qiblaBearing } from './qibla';

/**
 * Where the top of the phone points, in degrees clockwise from north.
 * The OS compass (watchHeadingAsync) is tilt-compensated and gives true north
 * once the position is known (magnetic declination applied). Without it, the
 * raw magnetometer: heading = atan2(−x, y) with the phone flat. (The old code
 * used atan2(y, x), which reads 90° when the phone faces north.)
 */
export function useHeading() {
  const [heading, setHeading] = useState(null);
  const [lowAccuracy, setLowAccuracy] = useState(false);

  useEffect(() => {
    let alive = true;
    let sub = null;
    const fallback = () => {
      Magnetometer.setUpdateInterval(100);
      sub = Magnetometer.addListener(({ x, y }) => {
        setHeading(((Math.atan2(-x, y) * 180) / Math.PI + 360) % 360);
      });
    };
    Location.watchHeadingAsync((h) => {
      const value = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
      if (value >= 0) setHeading(value);
      // Android reports 0–3 (3 = high); below 2 the compass needs calibrating.
      setLowAccuracy(typeof h.accuracy === 'number' && h.accuracy < 2);
    })
      .then((s) => { if (alive) sub = s; else s.remove(); })
      .catch(() => { if (alive) fallback(); });
    return () => { alive = false; sub?.remove(); };
  }, []);

  return { heading, lowAccuracy };
}

/**
 * The place to compute the Qibla from: the GPS position when allowed, else the
 * place chosen for prayer times. `source`: 'locating' | 'gps' | 'saved' |
 * 'denied' (no permission) | 'nofix' (allowed, but no position came).
 * `retry()` asks again (opens the system settings once the OS stops asking).
 */
export function useQiblaTarget() {
  const [state, setState] = useState({ source: 'locating', coords: null, bearing: null });
  const [attempt, setAttempt] = useState(0);
  const canAskRef = useRef(true);

  useEffect(() => {
    let alive = true;
    const use = (source, coords) => alive && setState({ source, coords, bearing: coords ? qiblaBearing(coords.latitude, coords.longitude) : null });
    (async () => {
      const saved = await getPlace().catch(() => null);
      const savedCoords = saved && !saved.isDefault ? { latitude: saved.latitude, longitude: saved.longitude } : null;
      if (savedCoords) use('saved', savedCoords); // shown right away, refined by GPS below
      else use('locating', null);
      const perm = await Location.requestForegroundPermissionsAsync().catch(() => ({ status: 'denied', canAskAgain: true }));
      canAskRef.current = perm.canAskAgain !== false;
      if (perm.status !== 'granted') { if (!savedCoords) use('denied', null); return; }
      // A recent known position answers at once; a fresh fix may take a while.
      const last = await Location.getLastKnownPositionAsync({ maxAge: 30 * 60 * 1000 }).catch(() => null);
      if (last) use('gps', last.coords);
      try {
        const pos = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 20000);
        use('gps', pos.coords);
      } catch (_e) {
        if (!last && !savedCoords) use('nofix', null);
      }
    })();
    return () => { alive = false; };
  }, [attempt]);

  const retry = useCallback(() => {
    if (!canAskRef.current) Linking.openSettings().catch(() => {});
    setAttempt((a) => a + 1);
  }, []);

  return { ...state, retry };
}

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);
}
