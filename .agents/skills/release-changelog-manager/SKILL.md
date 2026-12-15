---
name: release-changelog-manager
description: >-
  Manages JP Travel Pro dual version history: App Release Changelog
  (src/data/changelogData.js) and Trip Revision Snapshots (src/utils/snapshots.js).
  Use whenever cutting a new release or editing snapshot diff/rollback behavior.
---

# Release Changelog & Trip Snapshot Manager

## 1. App Release Changelog (`src/data/changelogData.js`) & `README.md` Sync
- Update `APP_VERSION`, `APP_RELEASE_DATE`, and prepend an entry to `CHANGELOG_RELEASES` whenever shipping new features or fixes.
- Keep `package.json` `"version"` aligned with `APP_VERSION`.
- **Mandatory `README.md` Sync**: On every version release, synchronously update `README.md` with the new version number, release date, and summary of changes so repository documentation always matches the live app version.
- Every changelog item requires `type` (`'feat' | 'improve' | 'fix'`) and localized `text` across all 5 languages (`zh-HK`, `en`, `ja`, `zh-CN`, `ko`).

## 2. Trip Revision Snapshots (`src/utils/snapshots.js`)
- `createTripSnapshot(trip, label, auto)` deep-clones `title`, `region`, `startDate`, `budgetHkd`, `members`, `days`, `wishlist`, `expenses`, and `packing` (never nest `snapshots` inside a snapshot payload).
- Restoring a snapshot (`handleRestoreSnapshot` in `src/App.jsx`) **must** first create an automatic backup snapshot (`auto: true`) of the current state before reverting so users can never lose uncommitted edits.
- `diffSnapshots(oldPayload, currentTrip, ratesFromHkd)` calculates added/removed stop names, day count delta, and HKD spending delta.
