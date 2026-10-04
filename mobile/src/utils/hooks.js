// Effects that should run at a given moment (on mount, on focus) but always
// with the component's latest values. Listing a function recreated on every
// render as a dependency would re-run the effect on every render; leaving it
// out (the old code) ran a stale copy, e.g. Home scheduling reminders in the
// previous language after the language was changed.
import { useCallback, useEffect, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';

/** A ref that always holds the latest value. */
export function useLatest(value) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

/** Runs fn (its latest version) each time the screen gains focus. */
export function useFocusRefresh(fn) {
  const latest = useLatest(fn);
  useFocusEffect(useCallback(() => latest.current(), [latest]));
}

/** Runs fn (its latest version) once, after the first render; fn may return a cleanup. */
export function useMount(fn) {
  const latest = useLatest(fn);
  useEffect(() => latest.current(), [latest]);
}
