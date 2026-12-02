# Tasks — Journal and reading UI

> Uses the story route (spec a), the map (spec b) and the playback hook (spec d).
> Shapes come from `src/shared/timeline.ts`.

- [ ] **1. Data layer.**
  - `src/data/historyRepo.ts` implementing `HistoryRepo` (`list/save/get`) over
    `localStorage` (`mhd.history.v1`), typed `DiaryEntry`, hide-not-delete.
  - `src/data/storyApi.ts`: `generateStory({entry,intensity})` POST `/api/story`,
    returns timeline or error result; detects offline. _Requirements: R1, R4._

- [ ] **2. Reusable primitives:** `Button`, `Card`, `Field`, `Badge`. Tokens
  only. _Requirement: R6._

- [ ] **3. State components:** `LoadingState`, `EmptyState`, `ErrorState`,
  `OfflineState` with in-theme copy. _Requirement: R5._

- [ ] **4. `IntensitySelector`** 1–5 with shared `INTENSITY_LABELS`, keyboard
  radio semantics, shows chosen label. _Requirement: R2._

- [ ] **5. `JournalForm`** (text box + placeholder + intensity + submit); emits
  `{entry,intensity}`, no fetching inside. _Requirement: R1._

- [ ] **6. `ReadingView`** renders the active beat's scene beside/above the map;
  highlights affected characters. _Requirement: R3._

- [ ] **7. `HistoryDrawer`/`HistoryList`** from `historyRepo.list()`; reopen to
  replay without a new API call. _Requirement: R4._

- [ ] **8. `AppShell`** responsive grid per design steering (no app chrome,
  website-first, nothing covers the UI). _Requirement: R7._

- [ ] **9. Wire the flow:** form → `generateStory` → loading/offline/error →
  save → playback → reading view. _Requirements: R1, R3, R5._

- [ ] **10. Tests:** `historyRepo` round-trip (save/list/get, hidden marker);
  intensity label mapping; a form submit path with the API mocked.

- [ ] **11. Run lint, typecheck, test, build; screenshot desktop + phone
  portrait + phone landscape with nothing overlapping.**

### Owner-run-in-Kiro note
The owner authors/runs this spec in Kiro and captures the screenshots; record the
Kiro-driven generation in KIRO_LOG.
