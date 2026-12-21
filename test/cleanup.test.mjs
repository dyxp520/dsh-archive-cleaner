import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

import { cleanArchivedSessions, directoryBytes, listArchivedSessions, resolveDshHome } from '../index.js';
import { createFakeWorkspaceRegistry } from './fake-workspace-registry.mjs';

const SESSION_A = 'session-11111111-1111-4111-8111-111111111111';
const SESSION_B = 'session-22222222-2222-4222-8222-222222222222';
const SESSION_C = 'session-33333333-3333-4333-8333-333333333333';

const WORKSPACE_FILE = ['storages', 'workspace.json'];
const CACHE_FILE = ['storages', 'session_projcache.json'];

/** Build a throwaway profile that looks like the real data directory. */
function profile() {
  const home = mkdtempSync(join(tmpdir(), 'archive-cleaner-'));
  mkdirSync(join(home, 'storages'), { recursive: true });
  const workspace = join(home, 'sessions', '--D-demo--');
  mkdirSync(join(workspace, SESSION_A), { recursive: true });
  mkdirSync(join(workspace, SESSION_B), { recursive: true });
  writeFileSync(join(workspace, SESSION_A, 'session.v4.jsonl.zstd'), Buffer.alloc(2048, 1));
  writeFileSync(join(workspace, SESSION_B, 'session.v4.jsonl.zstd'), Buffer.alloc(1024, 2));

  // A stale on-disk copy: the plugin must never read archived membership from it
  // nor rewrite it. The live registry passed to each call is the source of truth.
  writeFileSync(
    join(home, ...WORKSPACE_FILE),
    JSON.stringify({
      unit: { name: 'workspace', version: 2 },
      global: { initialized: true, archivedSessionIds: [SESSION_A, SESSION_B], pinnedSessionIds: [SESSION_B] },
      tables: {
        workspaces: {
          'w-1': { path: 'D:\\demo', title: 'demo', sessionIds: [SESSION_A, SESSION_B, SESSION_C] },
        },
      },
    }),
  );
  writeFileSync(
    join(home, ...CACHE_FILE),
    JSON.stringify({
      unit: { name: 'session_projcache', version: 1 },
      global: null,
      tables: { sessions: { [SESSION_A]: { identity: { createdAt: 1756000000000, cwd: 'D:\\demo' } } } },
    }),
  );
  return home;
}

function registryForProfile({
  archived = [SESSION_A, SESSION_B],
  pinned = [SESSION_B],
  members = [SESSION_A, SESSION_B, SESSION_C],
} = {}) {
  return createFakeWorkspaceRegistry({
    archived,
    pinned,
    workspaces: [{ id: 'w-1', path: 'D:\\demo', title: 'demo', sessionIds: members }],
  });
}

function readText(home, parts) {
  return readFileSync(join(home, ...parts), 'utf8');
}

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

test('resolveDshHome honours DSH_HOME and falls back to ~/.dsh', () => {
  // Platform-neutral paths: a literal "D:\data" is not absolute on POSIX, and
  // resolve() would anchor it to the working directory.
  const configured = join(tmpdir(), 'dsh-home-configured');
  const home = join(tmpdir(), 'dsh-home-user');
  assert.equal(resolveDshHome({ DSH_HOME: configured }, home), resolve(configured));
  assert.equal(resolveDshHome({}, home), join(home, '.dsh'));
  assert.equal(resolveDshHome({ DSH_HOME: '   ' }, home), join(home, '.dsh'));
});

test('lists only archived sessions, with size and workspace', () => {
  const home = profile();
  try {
    const registry = registryForProfile();
    const workspaceJson = readText(home, WORKSPACE_FILE);
    const listing = listArchivedSessions({ home, registry });
    assert.equal(listing.ok, true);
    assert.equal(listing.sessions.length, 2);
    assert.deepEqual(
      listing.sessions.map((row) => row.id).sort(),
      [SESSION_A, SESSION_B].sort(),
    );
    const a = listing.sessions.find((row) => row.id === SESSION_A);
    assert.equal(a.bytes, 2048);
    assert.equal(a.workspace, 'D:\\demo');
    assert.equal(a.cwd, 'D:\\demo');
    assert.equal(a.dir !== null, true);
    assert.equal(listing.totals.bytes, 3072);
    assert.equal(listing.totals.missing, 0);
    assert.equal(readText(home, WORKSPACE_FILE), workspaceJson);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('listing follows the live registry archive set, pins, and workspace membership', () => {
  const home = profile();
  try {
    const registry = registryForProfile();
    const workspaceJson = readText(home, WORKSPACE_FILE);
    const cacheJson = readText(home, CACHE_FILE);

    // workspace.json still says A+B are archived; the live registry says C, in a
    // renamed workspace, and C is pinned. Every displayed field must follow it.
    registry.setArchived([SESSION_C]);
    registry.setPinned([SESSION_C]);
    registry.setMembers('w-1', [SESSION_C]);
    registry.state.workspaces[0].path = 'E:\\live-workspace';

    const listing = listArchivedSessions({ home, registry });
    assert.equal(listing.ok, true);
    assert.deepEqual(listing.sessions.map((row) => row.id), [SESSION_C]);
    assert.equal(listing.sessions[0].workspace, 'E:\\live-workspace');
    assert.equal(listing.sessions[0].pinned, true);
    assert.equal(readText(home, WORKSPACE_FILE), workspaceJson);
    assert.equal(readText(home, CACHE_FILE), cacheJson);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('an empty archive set is reported as empty, not as an error', () => {
  const home = profile();
  try {
    const registry = registryForProfile();
    registry.setArchived([]);
    const listing = listArchivedSessions({ home, registry });
    assert.equal(listing.ok, true);
    assert.deepEqual(listing.sessions, []);
    assert.deepEqual(listing.totals, { count: 0, bytes: 0, missing: 0 });
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('reports sessions whose directory is already gone instead of failing', () => {
  const home = profile();
  try {
    rmSync(join(home, 'sessions', '--D-demo--', SESSION_B), { recursive: true, force: true });
    const listing = listArchivedSessions({ home, registry: registryForProfile() });
    const b = listing.sessions.find((row) => row.id === SESSION_B);
    assert.equal(b.dir, null);
    assert.equal(b.bytes, 0);
    assert.equal(listing.totals.missing, 1);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('quarantines the selected sessions, mutates the live registry, and notifies once', async () => {
  const home = profile();
  try {
    const registry = registryForProfile();
    const workspaceJson = readText(home, WORKSPACE_FILE);
    const cacheJson = readText(home, CACHE_FILE);
    const notified = [];
    const result = await cleanArchivedSessions({
      home,
      registry,
      ids: [SESSION_A],
      now: Date.UTC(2026, 0, 2, 3, 4, 5),
      notify: (id) => notified.push(id),
    });
    assert.equal(result.ok, true);
    assert.equal(result.moved.length, 1);
    assert.equal(result.moved[0].id, SESSION_A);
    assert.equal(result.bytesFreed, 2048);

    // Moved, not deleted.
    assert.equal(existsSync(join(home, 'sessions', '--D-demo--', SESSION_A)), false);
    assert.equal(existsSync(result.trashDir), true);
    assert.equal(existsSync(join(result.trashDir, SESSION_A, 'session.v4.jsonl.zstd')), true);

    // Restore map records where it came from.
    const restore = readJson(join(result.trashDir, 'restore-map.json'));
    assert.equal(restore[SESSION_A].from, join(home, 'sessions', '--D-demo--', SESSION_A));
    assert.equal(restore[SESSION_A].workspace, '--D-demo--');

    // Live registry: only A was unarchived, unpinned, and detached.
    assert.deepEqual(registry.calls.unarchive, [SESSION_A]);
    assert.deepEqual(registry.calls.unpin, [SESSION_A]);
    assert.deepEqual(registry.calls.detach, [{ workspaceId: 'w-1', sessionId: SESSION_A }]);
    assert.deepEqual(registry.archivedSessionIds, [SESSION_B]);
    assert.deepEqual(registry.pinnedSessionIds, [SESSION_B]);
    assert.deepEqual(registry.list()[0].sessionIds, [SESSION_B, SESSION_C]);
    assert.deepEqual(notified, [SESSION_A]);

    // The profile JSON files are never rewritten by the plugin.
    assert.equal(readText(home, WORKSPACE_FILE), workspaceJson);
    assert.equal(readText(home, CACHE_FILE), cacheJson);

    // The untouched session keeps working through the live registry.
    const listing = listArchivedSessions({ home, registry });
    assert.deepEqual(listing.sessions.map((row) => row.id), [SESSION_B]);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('refuses ids that are not archived, malformed, or already gone', async () => {
  const home = profile();
  try {
    const registry = registryForProfile();
    const workspaceJson = readText(home, WORKSPACE_FILE);
    const result = await cleanArchivedSessions({
      home,
      registry,
      ids: [SESSION_C, 'session-../../etc', '../../storages/workspace.json', 'nope'],
    });
    assert.equal(result.ok, false);
    assert.equal(result.moved.length, 0);
    const reasons = result.skipped.map((row) => row.reason);
    assert.equal(reasons.every((reason) => reason === 'not-archived'), true);
    // Nothing was moved or rewritten, and the live registry was left alone.
    assert.equal(existsSync(join(home, 'sessions', '--D-demo--', SESSION_A)), true);
    assert.equal(readText(home, WORKSPACE_FILE), workspaceJson);
    assert.equal(registry.archivedSessionIds.length, 2);
    assert.deepEqual(registry.calls.unarchive, []);
    assert.deepEqual(registry.calls.unpin, []);
    assert.deepEqual(registry.calls.detach, []);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('an empty selection is a no-op, not a crash', async () => {
  const home = profile();
  try {
    const registry = registryForProfile();
    const result = await cleanArchivedSessions({ home, registry, ids: [] });
    assert.equal(result.ok, false);
    assert.equal(result.moved.length, 0);
    assert.deepEqual(registry.calls.unarchive, []);
    assert.deepEqual(registry.calls.unpin, []);
    assert.deepEqual(registry.calls.detach, []);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('an archived id whose directory is gone only loses its live registry entries', async () => {
  const home = profile();
  try {
    const registry = registryForProfile();
    const cacheJson = readText(home, CACHE_FILE);
    const notified = [];
    rmSync(join(home, 'sessions', '--D-demo--', SESSION_A), { recursive: true, force: true });
    const result = await cleanArchivedSessions({
      home,
      registry,
      ids: [SESSION_A],
      now: Date.UTC(2026, 0, 2, 3, 4, 5),
      notify: (id) => notified.push(id),
    });
    assert.equal(result.ok, true);
    assert.equal(result.moved.length, 0);
    assert.deepEqual(result.pruned, [SESSION_A]);
    assert.equal(result.bytesFreed, 0);
    assert.equal(result.trashDir, null);

    assert.deepEqual(registry.calls.unarchive, [SESSION_A]);
    assert.deepEqual(registry.calls.unpin, [SESSION_A]);
    assert.deepEqual(registry.calls.detach, [{ workspaceId: 'w-1', sessionId: SESSION_A }]);
    assert.deepEqual(registry.archivedSessionIds, [SESSION_B]);
    assert.deepEqual(registry.list()[0].sessionIds, [SESSION_B, SESSION_C]);
    assert.deepEqual(notified, [SESSION_A]);
    // Display metadata still belongs to the projection cache and is not edited.
    assert.equal(readText(home, CACHE_FILE), cacheJson);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('purge mode deletes the directories and updates the live registry', async () => {
  const home = profile();
  try {
    const registry = registryForProfile();
    const workspaceJson = readText(home, WORKSPACE_FILE);
    const cacheJson = readText(home, CACHE_FILE);
    const notified = [];
    const result = await cleanArchivedSessions({
      home,
      registry,
      ids: [SESSION_A, SESSION_B],
      mode: 'purge',
      now: Date.UTC(2026, 0, 2, 3, 4, 5),
      notify: (id) => notified.push(id),
    });
    assert.equal(result.ok, true);
    assert.equal(result.mode, 'purge');
    assert.equal(result.moved.length, 0);
    assert.equal(result.deleted.length, 2);
    assert.equal(result.trashDir, null);
    assert.equal(result.bytesFreed, 3072);
    assert.equal(existsSync(join(home, 'sessions', '--D-demo--', SESSION_A)), false);
    assert.equal(existsSync(join(home, 'sessions', '--D-demo--', SESSION_B)), false);
    assert.equal(existsSync(join(home, '.session-trash')), false);

    assert.deepEqual(registry.archivedSessionIds, []);
    assert.deepEqual(registry.list()[0].sessionIds, [SESSION_C]);
    assert.deepEqual(registry.calls.unarchive, [SESSION_A, SESSION_B]);
    assert.deepEqual(registry.calls.unpin, [SESSION_A, SESSION_B]);
    assert.deepEqual(registry.calls.detach, [
      { workspaceId: 'w-1', sessionId: SESSION_A },
      { workspaceId: 'w-1', sessionId: SESSION_B },
    ]);
    assert.deepEqual(notified, [SESSION_A, SESSION_B]);
    assert.equal(readText(home, WORKSPACE_FILE), workspaceJson);
    assert.equal(readText(home, CACHE_FILE), cacheJson);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('an unknown cleanup mode is rejected before touching anything', async () => {
  const home = profile();
  try {
    const registry = registryForProfile();
    const result = await cleanArchivedSessions({ home, registry, ids: [SESSION_A], mode: 'shred' });
    assert.equal(result.ok, false);
    assert.match(result.error, /未知的清理模式/);
    assert.equal(existsSync(join(home, 'sessions', '--D-demo--', SESSION_A)), true);
    assert.deepEqual(registry.calls.unarchive, []);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('the live registry and the client are touched only for eligible cleaned ids', async () => {
  const home = profile();
  try {
    const registry = registryForProfile({ pinned: [SESSION_A, SESSION_B] });
    const notified = [];
    const result = await cleanArchivedSessions({
      home,
      registry,
      ids: [SESSION_A, SESSION_C, SESSION_B, 'nope'],
      now: Date.UTC(2026, 0, 2, 3, 4, 5),
      notify: (id) => notified.push(id),
    });
    assert.equal(result.ok, true);
    assert.deepEqual(result.moved.map((row) => row.id), [SESSION_A, SESSION_B]);
    assert.deepEqual(result.skipped.map((row) => row.id).sort(), [SESSION_C, 'nope'].sort());
    assert.deepEqual(registry.calls.unarchive, [SESSION_A, SESSION_B]);
    assert.deepEqual(registry.calls.unpin, [SESSION_A, SESSION_B]);
    assert.deepEqual(registry.calls.detach, [
      { workspaceId: 'w-1', sessionId: SESSION_A },
      { workspaceId: 'w-1', sessionId: SESSION_B },
    ]);
    assert.deepEqual(notified, [SESSION_A, SESSION_B]);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('a file-move failure is skipped and never announced to the client', async () => {
  const home = profile();
  try {
    const registry = registryForProfile();
    const notified = [];
    const now = Date.UTC(2026, 0, 2, 3, 4, 5);
    const trashDir = join(home, '.session-trash', '20260102T030405');
    // A non-empty destination makes rename() fail for B only.
    mkdirSync(join(trashDir, SESSION_B), { recursive: true });
    writeFileSync(join(trashDir, SESSION_B, 'blocker'), 'occupied');

    const result = await cleanArchivedSessions({
      home,
      registry,
      ids: [SESSION_A, SESSION_B, SESSION_C],
      now,
      notify: (id) => notified.push(id),
    });
    assert.equal(result.ok, true);
    assert.deepEqual(result.moved.map((row) => row.id), [SESSION_A]);
    assert.equal(
      result.skipped.some((row) => row.id === SESSION_B && row.reason.startsWith('move-failed:')),
      true,
    );
    assert.equal(
      result.skipped.some((row) => row.id === SESSION_C && row.reason === 'not-archived'),
      true,
    );
    assert.deepEqual(notified, [SESSION_A]);
    assert.deepEqual(registry.calls.unarchive, [SESSION_A]);
    assert.deepEqual(registry.calls.unpin, [SESSION_A]);
    assert.deepEqual(registry.calls.detach, [{ workspaceId: 'w-1', sessionId: SESSION_A }]);
    assert.equal(registry.archivedSessionIds.includes(SESSION_B), true);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('a failed live-registry update is skipped and never announced to the client', async () => {
  const home = profile();
  try {
    const registry = registryForProfile();
    const notified = [];
    registry.failOn('unarchive', SESSION_B);
    const result = await cleanArchivedSessions({
      home,
      registry,
      ids: [SESSION_A, SESSION_B],
      now: Date.UTC(2026, 0, 2, 3, 4, 5),
      notify: (id) => notified.push(id),
    });
    assert.equal(result.ok, true);
    assert.deepEqual(result.moved.map((row) => row.id), [SESSION_A, SESSION_B]);
    assert.equal(
      result.skipped.some((row) => row.id === SESSION_B && row.reason.startsWith('registry-failed:')),
      true,
    );
    assert.deepEqual(notified, [SESSION_A]);
    assert.deepEqual(registry.calls.unarchive, [SESSION_A, SESSION_B]);
    assert.deepEqual(registry.calls.unpin, [SESSION_A]);
    assert.deepEqual(registry.calls.detach, [{ workspaceId: 'w-1', sessionId: SESSION_A }]);
    assert.equal(registry.archivedSessionIds.includes(SESSION_B), true);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('directoryBytes sums nested files and ignores missing paths', () => {
  const home = profile();
  try {
    assert.equal(directoryBytes(join(home, 'sessions', '--D-demo--')), 3072);
    assert.equal(directoryBytes(join(home, 'sessions', 'nope')), 0);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
