---
name: release-changelog-manager
description: Manages JP Travel Pro dual version history — App Release Changelog (src/data/changelogData.ts), README.md sync, Service Worker cache bump, Trip Revision Snapshots (src/utils/snapshots.ts), and mandatory per-release skill audits. Use whenever cutting a new release or editing snapshot diff/rollback behavior.
---
# Release Changelog, Skill Audit & Trip Snapshot Manager

## 1. Mandatory Release Checklist (Every Version Bump)
Whenever cutting a new release (`vX.Y.Z`), complete **all** of the following in sync:
1. **App Release Changelog (`src/data/changelogData.ts`)**: Update `APP_VERSION`, `APP_RELEASE_DATE`, and prepend a new entry to `CHANGELOG_RELEASES`. Every item requires `type` (`'feat' | 'improve' | 'fix'`) and localized `text` across all 5 languages (`zh-HK`, `en`, `ja`, `zh-CN`, `ko`).
2. **Version & PWA Cache Sync**:
   - Align `"version"` in `package.json` with `APP_VERSION`.
   - Service Worker precache versioning is automated by `vite-plugin-pwa` (Workbox) on every `npm run build` (`public/sw.js` was removed in `v1.7.0`); no manual `CACHE_NAME` bump is needed.
3. **Mandatory `README.md` Sync**: Update `README.md` with the new version number, release date, and concise summary of changes so repository documentation always matches the live app.
4. **Quality Gates**: `npm run typecheck`, `npm run lint`, `npm run check:i18n`, `npm run test`, `npm run build` must all pass (also enforced by `.github/workflows/deploy.yml`) before asking the user to confirm commit/push.
5. **Mandatory Per-Release Skill Audit (`.agents/skills/`)**:
   - Inspect **all** workspace skills under `.agents/skills/` against the changes introduced in this release.
   - Check whether any skill should be **added** (new major subsystem/workflow), **updated** (changed schemas, rules, thresholds, or scripts), **merged** (overlapping scopes), or **deleted** (obsolete/removed feature).
   - If the audit finds structural skill changes (adding, deleting, or merging skills), confirm with the user first when they request "有問題先問我才行動".

## 2. Trip Revision Snapshots (`src/utils/snapshots.ts`)
- `createTripSnapshot(trip, label, auto)` deep-clones `title`, `region`, `startDate`, `budgetHkd`, `members`, `days`, `wishlist`, `importedTracks`, `photoFootprints`, `expenses`, and `packing` (never nest `snapshots` inside a snapshot payload).
- Restoring a snapshot (`handleRestoreSnapshot` in `src/App.tsx`) **must** first create an automatic backup snapshot (`auto: true`) of the current state before reverting so users can never lose uncommitted edits.
- `diffSnapshots(oldPayload, currentTrip, ratesFromHkd)` calculates added/removed stop names, day count delta, and HKD spending delta.
