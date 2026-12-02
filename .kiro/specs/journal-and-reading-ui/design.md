# Design — Journal and reading UI

## Layers / structure

- `AppShell` — website layout: hero, main grid (map + story), history drawer.
  Owns the responsive grid (desktop side-by-side, portrait stacked), no app
  chrome. Uses only design tokens.
- `JournalForm` — the "Dear diary..." text box, `IntensitySelector`, submit
  button. Emits `{ entry, intensity }` upward; no fetching inside it.
- `IntensitySelector` — 1–5 control, shows the chosen label from a shared
  `INTENSITY_LABELS` map (product.md values). Keyboard operable (radio semantics).
- `ReadingView` — renders the current beat's diary lines (and surprise line)
  beside/above the `SchoolMap` (spec b). Receives the active beat + controls from
  the playback hook (spec d). No story logic here.
- `HistoryDrawer` / `HistoryList` — lists saved entries via the data layer,
  reopens one to replay.
- State components: `LoadingState` ("the diary is writing back..."),
  `EmptyState`, `ErrorState`, `OfflineState`.
- Reusable primitives: `Button`, `Card`, `Field`, `Badge`.

## Data layer (side effects out of components)

- `src/data/storyApi.ts` — `generateStory({ entry, intensity })` → POST
  `/api/story`, returns `StoryTimeline` or an error result. Detects offline.
- `src/data/historyRepo.ts` — implements the `HistoryRepo` interface
  (`list/save/get`) over `localStorage` under one versioned key (`mhd.history.v1`).
  Single source of truth for stored-entry shape (typed `DiaryEntry`).

```ts
interface DiaryEntry {
  id: string;            // stable id (e.g. crypto.randomUUID())
  entry: string;         // the visitor's original text
  intensity: 1|2|3|4|5;
  timeline: StoryTimeline;
  createdAt: string;     // ISO
  hidden?: boolean;      // marker instead of deletion
}
```

## Flow

1. `JournalForm` → parent handler calls `generateStory`.
2. While pending: `LoadingState`. Offline: `OfflineState` (no call made for
   generation). Error payload / network failure: `ErrorState`.
3. On success: save via `historyRepo.save`, hand the timeline to the playback
   hook (spec d), render `ReadingView` + `SchoolMap`.
4. `HistoryDrawer` lists `historyRepo.list()`; selecting one loads its timeline
   and replays (no new API call).

## States

- Loading/empty/error/offline each have a dedicated component and in-theme copy
  from the design steering. Never a blank screen or a raw error.

## Responsive / non-blocking

- `AppShell` grid follows `.kiro/steering/design.md` layout table (desktop/tablet/
  phone portrait/landscape via orientation query + `clamp()`/container queries).
- Story text, journal box and controls sit above the map layer; the map never
  covers them. On narrow screens thoughts go to a panel below the map (spec d).

## Accessibility

- Labelled form controls, radio-group intensity, focus-visible, keyboard path
  through write → intensity → submit → play/pause/skip → history. AA contrast.
