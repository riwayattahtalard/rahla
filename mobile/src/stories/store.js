// Story data shared by the three story screens: the story fetched once per
// language and reciter (the chapter screen pages through it without a new
// request), and which chapters this phone has read.
import { useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { api } from '../api';
import { markRead, parseProgress } from './progress';

const memo = new Map();

/** The story in lang, timed for reciterId; null when it can't be loaded. */
export async function loadStory(slug, lang, reciterId) {
  const key = `${slug}|${lang}|${reciterId}`;
  if (memo.has(key)) return memo.get(key);
  const story = await api.getStory(slug, lang, reciterId);
  if (story?.chapters) memo.set(key, story); // failures are retried next time
  return story?.chapters ? story : null;
}

const KEY = 'storiesRead';
let progress = null; // loaded once, then kept in memory
let loading = null;
const listeners = new Set();

function readProgress() {
  if (progress) return Promise.resolve(progress);
  loading ||= SecureStore.getItemAsync(KEY).catch(() => null).then((raw) => {
    progress ||= parseProgress(raw);
    return progress;
  });
  return loading;
}

/** Marks a chapter read; every screen showing progress updates at once. */
export async function markChapterRead(slug, chapterId) {
  const next = markRead(await readProgress(), slug, chapterId);
  if (next === progress) return;
  progress = next;
  listeners.forEach((fn) => fn(next));
  SecureStore.setItemAsync(KEY, JSON.stringify(next)).catch(() => {});
}

/** The chapters read on this phone, kept current while the screen is mounted. */
export function useReadProgress() {
  const [state, setState] = useState(progress || {});
  useEffect(() => {
    listeners.add(setState);
    readProgress().then(setState);
    return () => { listeners.delete(setState); };
  }, []);
  return [state, markChapterRead];
}
