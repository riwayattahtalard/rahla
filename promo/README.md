# Rahla promo video

30-second promo for Rahla, built with [Remotion](https://www.remotion.dev) (React → MP4).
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
```

## Where things are

- `src/copy.ts`: every on-screen string. Quran text and translations are
  copied verbatim from the app's database; never retype them.
- `src/Promo.tsx`: the scene order, durations and transitions (30 fps, 900 frames).
- `src/scenes/`: one file per scene, each also previewable on its own under *Scenes*.
- `src/components/`: backdrop, headline, phone frame, app icon (`RahlaMark`), league badges.
- `public/sfx/`: sound effects from remotion.media. No music on purpose.

## Storyboard

| Time | Scene |
|---|---|
| 0–7 s | Hook: the words of An-Nas 1 light up as recited, then gather into the icon |
| 7–12 s | The Path: lessons unlock along the trail |
| 12–16 s | Spaced repetition: the forgetting curve, reset by each review |
| 16–20 s | Leagues: a full week, the streak, the medallion grows |
| 20–25 s | Every day: prayer, qibla, azkar, mushaf, khatm, kids |
| 25–27 s | Free, no ads, no tracking |
| 27–30 s | Icon + "Coming soon on Google Play" |

## To do

- English and Arabic versions (add `en`/`ar` to `src/copy.ts`, RTL layout for Arabic).
- A recitation of An-Nas 1 for the hook, recorded by someone who agrees to it.
- Store link / domain on the last card once the app is published.

Remotion is free for individuals and companies of up to 3 people; see its
[license](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md).
