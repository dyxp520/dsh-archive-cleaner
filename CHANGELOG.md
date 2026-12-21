# Changelog

## Unreleased

- Fix: cleaning archived sessions now updates DSH's live `workspaceRegistry`
  (`unarchiveSession`, `unpinSession`, and the owning workspace's
  `detachSession`) instead of rewriting `workspace.json`, and emits
  `api-session/removed` for each cleaned id so the current sidebar's session
  list drops the row immediately without a DSH restart. Listing reads the live
  registry too, so cleaned sessions no longer come back when DSH rewrites its
  registry.
- Test: cover live-registry listing and mutations, the immediate sidebar
  removal notification, and skipped ids.

## 0.2.4 — 2026-12-21

- Fix: activating after a hot update from 0.2.2 or earlier no longer fails
  with `webserver: duplicate exact route "/archive-cleaner/list"`. Those
  releases registered routes without plugin ownership, so their routes remain
  in the running Host. The plugin now reuses those compatible handlers until
  the next DSH restart instead of failing activation; on a fresh start it
  registers the current handlers with proper ownership.
- Test: simulate stale routes from an older release and verify activation
  succeeds; verify errors other than duplicate-route rejections still fail.

## 0.2.3 — 2026-12-21

- Fix: own both WebServer route registrations through `ctx.effect`, so
  unloading and re-activating the plugin releases the old routes instead of
  failing the next activation with
  `webserver: duplicate exact route "/archive-cleaner/list"`.
- Test: dispose and re-register the plugin against one fake WebServer and prove
  a second activation does not collide with the first.

## 0.2.2 — 2026-12-21

- Declare DSH 0.3 compatibility in `engines.dsh` (`^0.3.0-rc.4`), so DSH
  0.3.0-rc.4 and later 0.3.x builds accept the bundle; DSH evaluates this
  range instead of any `@deepseek-ai/dsh-*` peer ranges.
- Refresh the package description to name the Settings → General entry and
  both cleanup modes.

## 0.2.1 — 2026-11-02

- Remove the sidebar footer entry. The plugin now has exactly one entry point: a row
  in **Settings → General**. The Tools menu, its icons and its dictionaries are gone.
- `dsh.client.inject` now names the settings packages instead of the sidebar.

## 0.2.0 — 2026-11-02

- Add a delete mode: the confirmation page carries a checkbox
  `Delete the files instead of quarantining them`. Left unticked (the default) the
  directories are moved into `.session-trash/<stamp>/`; ticked, they are removed
  outright, the quarantine row is hidden, the confirm button reads
  `Delete permanently` and a red note states that nothing can be restored.
- Host: `cleanArchivedSessions({ mode })` accepts `quarantine` (default) or
  `purge`; an unknown mode is rejected before any file is touched.
- The clean route takes `mode` from the request body and echoes it in the response,
  so the client can report `Deleted N` versus `Cleaned N`.
- Tests: purge deletes the directories and leaves no quarantine, unknown mode aborts.

## 0.1.3 — 2026-11-02

- The empty state is explicit: with no archived sessions the dialog says so and offers
  only Close, and the Tools menu item labels itself `没有可清理的归档会话`.
- Keep the result line visible when a cleanup empties the list (it used to be replaced by
  the empty state before the user could read it).
- Test: an empty archive set reports `totals: 0` instead of an error.

## 0.1.2 — 2026-11-02

- Fix: the dialog was translucent because it reused `--dsw-menu-surface-fill`, a
  menu token that expects a backdrop blur. Dialogs now paint with the opaque
  `--dsw-alias-bg-layer-1`; the popover menu keeps the translucent menu surface.
- Darken and blur the scrim so the page behind cannot compete with the list.

## 0.1.1 — 2026-11-02

- Fix: clicking the menu item did nothing. The outside-click handler only ignored
  the trigger, so `mousedown` on the item closed the menu before `click` landed.
- Fix: the menu is portalled to `document.body`; inside the sidebar footer a
  transformed ancestor makes `position: fixed` resolve against itself and clip it.
- Add the confirmation step: selecting rows only enables **Next**; the second page
  repeats the count, the total size and the quarantine directory before cleaning.
- Add a secondary entry under **Settings → General** for hosts that render the
  sidebar footer differently.

## 0.1.0 — 2026-11-02

First release.

- Tools entry registered into `sidebar.footer.action`, beside the Settings button.
- Dialog lists archived sessions with workspace, creation time and size; selection is
  per row, with select-all / clear.
- Cleaning moves the selected session directories into
  `$DSH_HOME/.session-trash/<timestamp>/` and writes `restore-map.json`.
- The moved ids are pruned from `workspace.json` (`archivedSessionIds`,
  `pinnedSessionIds`, every workspace's `sessionIds`) and `session_projcache.json`,
  each backed up as `.bak-<timestamp>` first.
- Host validates every id: archived, well formed, inside `$DSH_HOME/sessions/`.
- An archived id whose directory is already gone is still actionable: cleaning it drops
  the stale registry entry (reported as `pruned`) instead of failing.
- Tests cover listing, quarantine, registry pruning, malformed ids and path traversal.
