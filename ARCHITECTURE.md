# Quarn — Architecture & conventions

How the code is organised and the rules every change must follow. Read this before opening a PR.

```
mobile/   React Native (Expo SDK 54) app
admin/    React + Vite back-office
backend/  Go 1.26 API (Fiber, sqlx, PostgreSQL)
asr/      Self-hosted Quran speech recognition (FastAPI + Whisper)
```

---

## 1. Backend layers

Dependencies only point inwards. A layer never imports one to its left.

```
delivery/http  →  service (interfaces)  →  domain  ←  repository/postgres
   handlers         service/impl             entities,        SQL only
                    business rules           repo interfaces
                          ▲
                     internal/app  (composition root: wires everything)
```

| Package | Owns | Must not |
|---|---|---|
| `internal/domain` | Entities, repository interfaces, pure rules shared by several services (`GoalEventTypes`, `GoalPeriodStart`, `ProgressPct`, `TotalSurahs`…) | Import any other internal package |
| `internal/service` | One interface per feature (`CircleService`, `GoalService`…) | Contain code |
| `internal/service/impl` | Business rules: validation, permissions, orchestration | Write SQL, touch `fiber` |
| `internal/repository/postgres` | SQL and row mapping | Decide permissions or validate business input |
| `internal/delivery/http` | Parse the request, call **one service**, write the response | Call a repository, contain business rules |
| `internal/app` | `LoadConfig`, `NewContainer` (wiring), `NewServer` (middleware + routes) | Contain business rules |

`main.go` only loads config, opens the DB, runs migrations and starts the server.

### Dependency inversion in practice
- Services receive **interfaces**, and the narrowest one that works (ISP). Examples:
  - `domain.CircleAccess` (`Membership(circleID, userID)`) is shared by the circle and assignment services.
  - `GoalService` depends on `activityCounter`, not on the whole `AnalyticsRepository`.
  - The learn and azkar services depend on `activityRecorder` (`RecordEvent`), not on analytics internals.
- All wiring happens in `internal/app/container.go`, in dependency order. To add a feature: repository → service → a line in `NewContainer` → routes in `registerRoutes`.

---

## 2. Conventions (backend)

### Errors
- Services return `apperror` values: `Validation`/`BadRequest` (400), `Unauthorized` (401), `Forbidden` (403), `NotFound` (404), `Conflict` (409).
- Handlers **`return err`**. Never write `c.Status(500).JSON(err.Error())`: the central `errorHandler` (`internal/app/server.go`) maps `apperror` to its status and body `{"code","message"}`. It also logs every unexpected error and masks it as a 500.
- Never ignore an error (`x, _ :=`). The only accepted exceptions carry a comment explaining why (e.g. best-effort cleanup).

### Handlers
- Current user: `userID, err := currentUser(c)` (or `currentUserUUID`). Path ints: `paramInt(c, "id")`. Optional query ints: `c.QueryInt("x", default)`.
- A bad body → `apperror.BadRequest("invalid request body")`.

### Authorisation
- Checked in the **service**, never in the handler or the SQL.
- Circles: reads need membership, writes that change the circle (goals, theme, assignments) need ownership: `requireMember` / `requireOwner`.
- Per-user rows (habits, goals, progress…) are always filtered by `user_id` in the query, and a row the user doesn't own is a 404.

### Repositories
- Prefer `db.Select` / `db.Get` (sqlx): they close rows and check errors. With `rows.Next()`, always `defer rows.Close()`, return on a `Scan` error and end with `return x, rows.Err()`.
- Never hold an open `rows` while running another query (it pins a pooled connection).
- `LIKE` input goes through `likePattern` (escapes `%`, `_`, `\`).

### Activity & gamification: single entry point
Every "the user did something" goes through **`AnalyticsService.RecordEvent`**. It logs the activity, then runs the consequences: badges, personal goals, circle shared goals, Ummah Pulse. Consequences are best effort (logged, never returned) so a failing badge never loses the activity.

The server records business events itself (`complete_azkar` in `AzkarService.CompleteAzkar`, lesson practice in `LearnService`). Clients must not be the source of truth for events that feed goals or badges.

| Event | Feeds |
|---|---|
| `view_content` (surah) | `read_ayahs` goals, growth chart, pulse `quran` |
| `complete_azkar` | `complete_azkar` goals, `dhikr_100` badge, pulse `dhikr` |
| `complete_audio` | `listen_surahs` goals, `audio_*` badges |

### Sessions & accounts
- Access tokens last **1 hour**, refresh tokens 7 days. Both carry the user's `token_version` (`ver` claim): raising it (`RevokeSessions`, a password reset) ends every session at the next refresh, and immediately on admin routes.
- Emails are stored lower-case (`NormalizeEmail`) and looked up case-insensitively.
- Password reset needs the email **and** the 6-digit code. The code is stored as an HMAC, allows 5 guesses (claimed atomically) and lasts 15 minutes; one new code per minute.
- `POST /analytics/log` only accepts `domain.ClientEventTypes`. Anything that pays XP or completes goals is recorded by the server itself.

### Config & security
- Configuration comes only from environment variables (`internal/app/config.go`). The server refuses to start without `JWT_SECRET` (≥ 16 chars).
- Public routes (auth, crash reports) are registered **before** the JWT group in `registerRoutes`. Fiber applies a group's middleware to every route registered after it.
- Request bodies: 2 MB by default. Larger routes (recitation upload, admin audio upload) are listed in `BodySizeLimit` (`internal/app/server.go`); the server streams bodies over the limit so they are refused before being read.
- Uploads: the file extension must be in an allowlist, and ids embedded in file names are validated. Never reuse a client file name.

### Migrations
Versioned SQL in `backend/migrations/NNNN_name.sql`, embedded and applied at start-up (`schema_migrations`). Never edit a migration that has already been applied: add a new one.
- `init.sql` (the first schema, applied by the binary as version `init`) then `0000_baseline` (the tables that old one-off scripts created) let a brand-new database reach the same schema (checked by building one from scratch and diffing `pg_dump --schema-only`). Write migrations idempotent (`IF NOT EXISTS`, guarded `DO` blocks).
- The scripts in `backend/scripts/legacy-sql/` are history: never run them on a live database.

### Rate limits
- Per IP: 600 requests/min (flood guard; a mobile operator's NAT puts many users behind one address).
- Per signed-in user: 180/min on the API, 12/min for speech recognition. Auth endpoints have their own per-IP budgets.
- Audio files are not rate limited (Caddy serves them in production; `app.Static` with byte ranges in development).

---

## 3. Mobile

- **API access only through `src/api.js`**, which has three helpers:
  - `get(path, fallback)`: never throws, and returns `fallback` on any failure. List endpoints always give an array, so screens can `.map` safely.
  - `send(method, path, body)`: throws an `Error` carrying the server `message`. Use it for forms and user actions and show the error.
  - `fire(method, path, body)`: background writes (progress, analytics) that must never block the user.
  - Session renewal (refresh token on 401) happens in `apiFetch`, transparently.
- Every screen handles a `null` result (error state) as well as a loading state.
- Hooks are always called before any early `return` (rules of hooks).
- Strings go through `t(key, vars)`. Add every key to `src/locales/en.js`, `fr.js` and `ar.js` (a test checks they match).
- Animations use the kit in `src/components/motion.js` (Reanimated 4, New Architecture).
- Audio goes through `expo-audio`: `src/context/AudioContext.js` for recitations (one player, lock-screen controls, `playTrack(url, …, { onFinish })`, speed, seek), `src/audio/player.js` for short clips (`playClip`: words, letters, the kids' voice) and recorders.
- Effects that must run on mount or on focus with the latest values use `useMount` / `useFocusRefresh` / `useLatest` (`src/utils/hooks.js`) rather than leaving dependencies out.
- Lint: `npm run lint` must report **0 errors and 0 warnings**. Tests: `npm test`.

### Navigation and guest mode
- Five tabs: Home · Quran · Path · Prayer · More. Every other screen is in the root stack (`ROOT_SCREENS` in `App.js`) and opens from anywhere; to reach a screen inside a tab's stack, use `src/navigation/links.js` (React Navigation 7 only finds nested screens through their parents).
- Guests (no account) read the Quran, listen, search, see prayer times, Qibla, azkar and tasbih. On the API these are the routes registered on the `public` group with `OptionalJWT` (before the JWT group). Screens that keep personal data are marked in `ROOT_SCREENS` and wrapped in `AccountGate`; actions (bookmark, favourite) call `askForAccount`.
- In `api.js`, guest mode keeps the reading position on the phone (handed to the account at sign-up) and skips personal calls. Sign-out removes the account's data from the phone (`accountData.js`).

### The Path (gamification)
- **XP is awarded only by the server**, in `AnalyticsService.RecordEvent` → `ProgressService.AwardForEvent`. What each activity is worth lives in `domain.XPForEvent`, with daily caps on the sources that could be farmed. A recitation session records a `learn_session` event with its mode, pass status and ayah count.
- **One daily goal, one streak** (`user_progress`), in the user's timezone. Freezes are earned every 7 streak days, 2 at most. The award runs on the locked progress row, so two events can't both "reach" the goal.
- **Leagues reward consistency**: 5+ goal days in a week moves you up, 0–1 moves you down. They are rolled over lazily on the next visit, with no cron job. There are no global leaderboards, only circle tables.
- **The map** (`GET /learn/path`) is built by `domain.BuildPath`: courses become sections, lessons become units, with the steps listen → read → memory. Mastered units carry a strength that fades from the spaced-repetition state. A section challenge (≥ 85% from memory) opens the next section. It can also be taken early from any open section ("test out", i.e. placement). A passed section keeps all its surahs open for practice. A mode is ticked only when passed.
- Mobile: `src/path/` holds pure geometry (tested), the vector league icons, the landscapes and the nodes. `PathScreen` replaces the old Learn home.

### Kids mode (Noorani Qaida)
- The curriculum is **generated** by `domain.QaidaCurriculum()` (letters, shapes, harakat, tanween, sukun, madd, words) and served by `GET /kids/curriculum`. Lesson keys (`letters-1`…) are stable and progress rows reference them. Changing the course means changing that function and its tests, never the database.
- Children have no account: `kid_profiles` belong to the parent, and every `/kids/:id` call goes through `kidOf` (another family's child gives a 404). Lessons unlock in course order, and the server enforces it.
- Mobile: game logic is pure and tested (`src/kids/activities.js`). Letters play the recordings in `static/audio/alphabet`, and everything else uses the phone's own Arabic text-to-speech (`expo-speech`). While a child is active, `App.js` mounts **only** the kids navigator. Leaving needs the parent gate.

### Stories of the prophets (قصص الأنبياء)
- Tables `prophets` and `prophet_story_chapters` (migration `0022`, generated by `backend/scripts/gen_prophet_stories.mjs` from `scripts/prophets/*.mjs`). Every text exists in ar/en/fr. The public API (`GET /stories?lang=`, `GET /stories/:slug?lang=&reciter_id=`) answers in one language, falling back to English then Arabic (`domain.StoryText`). The admin edits every language (`/admin/stories`).
- **Content rule:** a chapter retells only what its own Quran passage (`surah_number`, `ayah_start`–`ayah_end`) says. The app shows that passage with its translation and recites it with the user's reciter (one player on the full-surah file, the verse highlighted from the stored timings). No invented details, no Isra'iliyyat. Have new or edited text checked by someone qualified.
- **Pictures** (`static/images/prophets/<slug>.jpg`, drawn by `scripts/gen_prophet_images.mjs`) show places and signs only, **never a human figure**: prophets are not depicted. Admin uploads (`POST /admin/stories/upload`, jpg/png/webp sniffed, audio up to 60 MB) go to `uploads/stories/`.
- **Narration:** a recording per language when uploaded, otherwise the phone's text-to-speech (`src/stories/audio.js`). A recording is only used when the text is in that same language.
- Read chapters stay on the phone (`storiesRead` in SecureStore, `src/stories/progress.js`); stories are open to guests and kept for offline reading.

---

## 4. Quality gates (run before every commit)

```bash
# backend
cd backend && gofmt -l . && go vet ./... && staticcheck ./... && go test ./...
# mobile
cd mobile && npm run lint && npm test && npx expo export --platform android
# admin
cd admin && npm run build
```

---

## 5. Known technical debt

- The spiritual-rhythm chart buckets activity by **server** hour. It should use the user's timezone.
- `TotalListeningTime` is an estimate (5 min per play) until the player reports durations.
- `DetectContentType` doesn't recognise every audio container, so uploads are validated by extension plus a deny-list of sniffed types.
