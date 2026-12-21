# t2 client notification evidence

Installed DSH `0.3.0-rc.4`: `dsh-api-session-controller` and `dsh-api-remotes`
package versions read as `0.3.0-rc.4` from the installed asar. The notification
path was confirmed against the installed sources below.

## Host event → client session list

1. Host event declaration: `dsh-api-session-controller/src/types.ts:624`
   `'api-session/removed'(sessionId: SessionId): void`.
2. Existing host emitter: `dsh-api-session-controller/src/index.ts:159-161`
   emits `ctx.emit('api-session/removed', session.id)` on `session/disposed`.
3. Forwarding allowlist: `dsh-api-remotes/src/remote-events.ts:33`
   `{ event: 'api-session/removed', mode: 'emit', resources: { session: (sessionId): SessionId => sessionId } }`.
4. Host forwarding: `dsh-api-remotes/src/index.ts:52-58` registers `ctx.on` for
   every allowlisted entry and queues the event arguments.
5. Client subscription: `dsh-api-session-controller/src/client/index.ts:126`
   `ctx.remote.$on('api-session/removed', (sessionId) => { sessions.handleSessionRemoved(sessionId) })`.
6. Client list mutation: `dsh-api-session-controller/src/client/sessions/manager.ts:689-696`
   `handleSessionRemoved` records `{ kind: 'remove', sessionId }`;
   `recordMutation` applies it at `:585-589`; `applyMutation` filters the row at
   `:838-839`. `client/sessions/service.ts:416-417` delegates to the manager.

The plugin uses exactly that path: `index.js:393` emits
`ctx.emit('api-session/removed', id)` from the host, only after the live
`workspaceRegistry` update for that id succeeds (`index.js:293-302`). The list
route passes the live registry and the clean route passes the emitter in
`index.js:388-393`, `:408`, `:431`.

## Tests

- `test/cleanup.test.mjs:161` — each cleaned id triggers `notify` once; skipped
  ids do not.
- `test/cleanup.test.mjs:340` — mixed selection: notification only for
  `SESSION_A` and `SESSION_B`, never for non-archived/invalid ids.
- `test/cleanup.test.mjs:367` — file-move failure for `SESSION_B` is skipped and
  not announced; only `SESSION_A` is notified.
- `test/cleanup.test.mjs:405` — live-registry failure for `SESSION_B` is skipped
  and not announced.
- `test/lifecycle.test.mjs:131` — applied routes: list follows the fake live
  registry, clean emits `api-session/removed` with the cleaned id, and the stale
  `workspace.json` stays unchanged.

`npm test` full output: `.dev/session-registry-live-delete/reports/t2-tests.md`
(exit code 0, 19/19 pass).
