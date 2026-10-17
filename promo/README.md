# Rahla promo video

31-second promo for Rahla, built with [Remotion](https://www.remotion.dev) (React → MP4).
Every screen is drawn in code (no screenshots), so it stays sharp, animates, and
can be translated.

| Composition | Size | For |
|---|---|---|
| `Rahla-Vertical-FR` | 1080×1920 | Reels, TikTok, Shorts, WhatsApp status |
| `Rahla-Landscape-FR` | 1920×1080 | YouTube → Play Store promo video, landing page |

## Commands

```console
npm i                     # once
npm run dev               # preview and scrub in Remotion Studio
npm run render            # both MP4s into out/ (not committed)
npm run fetch-audio       # the recitation (run by dev/render; not committed)
```

## Where things are

- `src/copy.ts`: every on-screen string. Quran text and translations are
  copied verbatim from the app's database; never retype them.
- `src/Promo.tsx`: the scene order, durations and transitions (30 fps, 945 frames).
- `src/scenes/`: one file per scene, each also previewable on its own under *Scenes*.
- `src/components/`: backdrop, headline, phone frame, app icon (`RahlaMark`), league badges.
- `public/sfx/`: sound effects from remotion.media. No music on purpose, and no
  effect ever plays over the recitation.
- `public/audio/`: An-Nas from the reciter files the app streams (quranicaudio.com),
  downloaded on demand. The words light up on the app's own word timings.

## Storyboard

| Time | Scene |
|---|---|
| 0–10 s | Hook: An-Nas 1 recited (Alafasy), each word lights up in time, then the verse gathers into the icon |
| 10–15 s | The Path: lessons unlock along the trail |
| 15–19 s | Spaced repetition: the forgetting curve, reset by each review |
| 19–23 s | Leagues: a full week, the streak, the medallion grows |
| 23–27 s | Every day: prayer, qibla, azkar, mushaf, khatm, kids |
| 27–29 s | Free, no ads, no tracking |
| 29–31.5 s | Icon + "Coming soon on Google Play" |

## To do

- English and Arabic versions (add `en`/`ar` to `src/copy.ts`, RTL layout for Arabic).
- Check the terms for using the Alafasy recording in ads (the app streams it from
  quranicaudio.com; a promo is a different use), or swap in a recitation recorded
  with the reciter's agreement: replace the file and `WORD_MS` in `src/scenes/Opening.tsx`.
- Store link / domain on the last card once the app is published.

Remotion is free for individuals and companies of up to 3 people; see its
[license](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md).
