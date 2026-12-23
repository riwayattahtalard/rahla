# Quranic Sync System Documentation

This document describes the high-precision audio-text synchronization architecture implemented to achieve a studio-grade "Karaoke-style" reading experience.

---

## 🏗️ Architecture Overview

The system transitions from external API dependencies to a fully self-hosted, localized ecosystem.

### 1. Backend Infrastructure
- **Storage**: All 114 Surahs (Mishary Rashid Alafasy) are stored in `backend/static/audio/`.
- **Audio Source**: Switched from generic tracks to **QDC (Quranic Data Collection)** calibrated MP3s. These files are precisely edited by professionals to match millisecond timings.
- **Database**: The `ayahs` table now includes `audio_timestamp_start` and `audio_timestamp_end` (INTEGER, milliseconds).

### 2. Data Synchronization (Automation)
Two primary scripts manage the ecosystem:
- **`sync_ayah_timings.js`**: Fetches 6,236 Ayah-level timing markers from Quran.com v4 API (Recitation ID 7).
- **`sync_reciter_timings.js`**: An optimized, N+1 query-free script that fetches word-level timing data for multiple reciters concurrently (Mishary, Husary, AbdulBaset, Sudais) and upserts them into `ayah_audio_sync`.
- **`sync_audio.js`**: Downloads the corresponding QDC-calibrated audio files, ensuring 1:1 parity with database timestamps.

### 3. Mobile Synchronization Engine
The `QuranReaderScreen.js` has been logic-hardened for performance and precision:
- **High-Precision Lookups**: Uses strict millisecond range comparisons (`position >= start && position <= end`) to find the active verse.
- **Auto-Scroll**: Utilizes a `FlatList` ref to programmatically scroll the active Verse into focus at `viewPosition: 0.3`.
- **Reciter-Aware Offsets**: Intelligently applies custom audio offsets (`audio_offset_ms_s1` and `audio_offset_ms_sn`) depending on the reciter's specific audio characteristics (e.g., handling Sudais's natural Basmala vs. long Istiadha intros for other reciters).

---

## 🎨 UI Enhancements
- **Emerald Focus**: Active Verses are highlighted with a glowing emerald background (`accent + '12'`) and a subtle scale transformation.
- **Glass-Morphism**: The active Verse number box glows and scales to provide immediate visual feedback.
- **Header Glow**: The top-level Basmala header highlights during opening audio formulas, eliminating "dead air" confusion.

---

## 🛠️ Maintenance Commands

### To Re-Sync Ayah Timings:
```bash
docker-compose exec backend node sync_ayah_timings.js
```

### To Update Precision Audio:
```bash
docker-compose exec backend node scripts/sync_audio.js
```

### To Rebuild Backend Domain:
```bash
docker-compose build --no-cache backend && docker-compose up -d backend
```
