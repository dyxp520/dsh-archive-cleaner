/**
 * dsh-archive-cleaner — host half.
 *
 * Archiving a conversation in DSH only hides it: the session log stays on disk
 * forever and the sidebar keeps no way to remove it. This plugin lists those
 * archived sessions and moves the selected ones into a quarantine folder
 * (`$DSH_HOME/.session-trash/<stamp>/`), then removes their ids through the
 * live `workspaceRegistry` and tells the client session list to drop the rows.
 *
 * The Client half renders the footer action; every mutation happens here, in the
 * host process, because only the host knows where the profile actually lives.
 */

import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve, sep } from 'node:path';

export const inject = ['webServer', 'workspaceRegistry'];

const SESSION_ID = /^session-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TRASH_DIR = '.session-trash';
const PROJ_CACHE = ['storages', 'session_projcache.json'];

/** The harness home this process uses: `$DSH_HOME`, else `~/.dsh`. */
export function resolveDshHome(env = process.env, home = homedir()) {
  const configured = String(env.DSH_HOME ?? '').trim();
  return configured === '' ? join(home, '.dsh') : resolve(configured);
}

/** Read a JSON file, returning `fallback` when it is absent or unreadable. */
function readJson(file, fallback = null) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

/**
 * Snapshot the live workspace registry. Archive and pin membership are owned by
 * DSH's in-memory registry; the profile's `workspace.json` is only one of its
 * persistence backends and must never be read or written by this plugin.
 */
function liveRegistry(registry) {
  if (registry === null || registry === undefined) return null;
  return {
    archived: Array.isArray(registry.archivedSessionIds) ? [...registry.archivedSessionIds] : [],
    pinned: new Set(Array.isArray(registry.pinnedSessionIds) ? registry.pinnedSessionIds : []),
    workspaces: typeof registry.list === 'function' ? registry.list() : [],
  };
}

/** Total bytes of a directory tree; unreadable entries count as zero. */
export function directoryBytes(dir) {
  let total = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop();
    let entries;
    try {
      entries = readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const next = join(current, entry.name);
      if (entry.isDirectory()) stack.push(next);
      else if (entry.isFile()) {
        try {
          total += statSync(next).size;
        } catch {
          // A file removed mid-walk simply does not count.
        }
      }
    }
  }
  return total;
}

/** All session directories under `<home>/sessions/<workspace>/`, keyed by id. */
function sessionDirectories(home) {
  const root = join(home, 'sessions');
  const found = new Map();
  let workspaces;
  try {
    workspaces = readdirSync(root, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const workspace of workspaces) {
    if (!workspace.isDirectory()) continue;
    let sessions;
    try {
      sessions = readdirSync(join(root, workspace.name), { withFileTypes: true });
    } catch {
      continue;
    }
    for (const session of sessions) {
      if (!session.isDirectory() || !SESSION_ID.test(session.name)) continue;
      found.set(session.name, join(root, workspace.name, session.name));
    }
  }
  return found;
}

/**
 * Describe every archived session of this profile.
 *
 * Only ids the live registry calls archived are reported: a session directory on
 * disk that the profile never archived is not this plugin's business. Workspace
 * membership and pins also come from the live registry.
 */
export function listArchivedSessions({ home = resolveDshHome(), now = Date.now(), registry } = {}) {
  const live = liveRegistry(registry);
  if (live === null) {
    return { ok: false, error: '实时 workspaceRegistry 不可用', home, sessions: [] };
  }
  const archived = live.archived;
  const pinned = live.pinned;

  const workspaceOf = new Map();
  for (const workspace of live.workspaces) {
    const label = workspace?.path || workspace?.title || workspace?.id || '';
    for (const sessionId of workspace?.sessionIds ?? []) workspaceOf.set(sessionId, label);
  }

  // The projection cache is display metadata only (createdAt/cwd). Archive
  // membership and workspace labels above always come from the live registry.
  const identityOf = new Map();
  const cache = readJson(join(home, ...PROJ_CACHE));
  for (const [sessionId, row] of Object.entries(cache?.tables?.sessions ?? {})) {
    identityOf.set(sessionId, row?.identity ?? {});
  }

  const onDisk = sessionDirectories(home);
  const sessions = archived.map((id) => {
    const dir = onDisk.get(id) ?? null;
    const identity = identityOf.get(id) ?? {};
    return {
      id,
      dir,
      bytes: dir === null ? 0 : directoryBytes(dir),
      workspace: workspaceOf.get(id) ?? '',
      cwd: identity.cwd ?? '',
      createdAt: typeof identity.createdAt === 'number' ? identity.createdAt : null,
      pinned: pinned.has(id),
    };
  });
  sessions.sort((a, b) => b.bytes - a.bytes || String(a.id).localeCompare(String(b.id)));

  return {
    ok: true,
    home,
    generatedAt: now,
    trashRoot: join(home, TRASH_DIR),
    sessions,
    totals: {
      count: sessions.length,
      bytes: sessions.reduce((sum, row) => sum + row.bytes, 0),
      missing: sessions.filter((row) => row.dir === null).length,
    },
  };
}

/** Keep only ids that are archived, and resolve their directory when it exists. */
function selectTargets(home, ids, archivedIds) {
  const wanted = new Set(ids);
  const onDisk = sessionDirectories(home);
  const archived = new Set(archivedIds);
  const targets = [];
  const skipped = [];
  for (const id of wanted) {
    if (!SESSION_ID.test(String(id)) || !archived.has(id)) {
      skipped.push({ id, reason: 'not-archived' });
      continue;
    }
    const dir = onDisk.get(id);
    if (dir === undefined) {
      // Archived, but its files were already moved away: only the registry entry
      // is left, so cleaning means dropping that entry instead of moving bytes.
      targets.push({ id, dir: null });
      continue;
    }
    // Defence in depth: the directory must still live under `<home>/sessions/`.
    const root = resolve(home, 'sessions') + sep;
    if (!resolve(dir).startsWith(root)) {
      skipped.push({ id, reason: 'escapes-sessions-root' });
      continue;
    }
    targets.push({ id, dir });
  }
  return { targets, skipped };
}

/**
 * Remove the given archived sessions from disk and from the live workspace
 * registry, then notify the client session list about every cleaned id.
 *
 * `mode: 'quarantine'` (the default) moves each directory into
 * `.session-trash/<stamp>/` and writes a `restore-map.json`, so nothing is lost.
 * `mode: 'purge'` deletes the directories outright; the caller asked for that and
 * the response reports the bytes that will not come back.
 *
 * The file operations are unchanged. Each id whose files were successfully
 * removed (or that only had a stale registry entry) is then unarchived, unpinned,
 * detached from its owning workspace, and announced with `notify(id)`. An id
 * that was skipped or whose registry update failed is neither detached nor
 * announced, so the sidebar keeps showing it for a retry.
 */
export async function cleanArchivedSessions({
  home = resolveDshHome(),
  ids = [],
  now = Date.now(),
  mode = 'quarantine',
  registry,
  notify = () => {},
} = {}) {
  if (mode !== 'quarantine' && mode !== 'purge') {
    return { ok: false, error: `未知的清理模式：${mode}`, mode, moved: [], deleted: [], pruned: [], skipped: [] };
  }
  if (!Array.isArray(ids) || ids.length === 0) {
    return { ok: false, error: '没有选中任何会话', mode, moved: [], deleted: [], pruned: [], skipped: [] };
  }
  const live = liveRegistry(registry);
  if (live === null) {
    return { ok: false, error: '实时 workspaceRegistry 不可用', mode, moved: [], deleted: [], pruned: [], skipped: [] };
  }
  const stamp = new Date(now).toISOString().replace(/[-:]/g, '').replace(/\..+$/, '');
  const { targets, skipped } = selectTargets(home, ids, live.archived);
  if (targets.length === 0) {
    return {
      ok: false,
      error: '没有可清理的会话（可能已被移走或未归档）',
      mode,
      moved: [],
      deleted: [],
      pruned: [],
      skipped,
      trashDir: null,
    };
  }

  const movable = targets.filter((target) => target.dir !== null);
  const pruneOnly = targets.filter((target) => target.dir === null).map((target) => target.id);
  const trashDir = join(home, TRASH_DIR, stamp);

  const moved = [];
  const deleted = [];
  const restore = {};

  if (mode === 'quarantine') {
    if (movable.length > 0) mkdirSync(trashDir, { recursive: true });
    for (const target of movable) {
      const destination = join(trashDir, target.id);
      try {
        renameSync(target.dir, destination);
      } catch (error) {
        skipped.push({ id: target.id, reason: `move-failed: ${error.code ?? error.message}` });
        continue;
      }
      moved.push({ id: target.id, from: target.dir, to: destination });
      restore[target.id] = { from: target.dir, workspace: basename(dirname(target.dir)) };
    }
    if (moved.length > 0) {
      writeFileSync(join(trashDir, 'restore-map.json'), `${JSON.stringify(restore, null, 2)}\n`, 'utf8');
    }
  } else {
    for (const target of movable) {
      const bytes = directoryBytes(target.dir);
      try {
        rmSync(target.dir, { recursive: true, force: true });
      } catch (error) {
        skipped.push({ id: target.id, reason: `delete-failed: ${error.code ?? error.message}` });
        continue;
      }
      deleted.push({ id: target.id, from: target.dir, bytes });
    }
  }

  if (moved.length === 0 && deleted.length === 0 && pruneOnly.length === 0) {
    return {
      ok: false,
      error: mode === 'quarantine' ? '所有会话都移动失败' : '所有会话都删除失败',
      mode,
      moved,
      deleted,
      pruned: [],
      skipped,
      trashDir: null,
    };
  }

  const cleanedIds = [...new Set([...moved, ...deleted].map((row) => row.id).concat(pruneOnly))];
  for (const id of cleanedIds) {
    try {
      await registry.unarchiveSession(id);
      await registry.unpinSession(id);
      for (const workspace of registry.list()) {
        if (workspace.sessionIds.includes(id)) await workspace.detachSession(id);
      }
    } catch (error) {
      skipped.push({ id, reason: `registry-failed: ${error?.code ?? error?.message ?? error}` });
      continue;
    }
    try {
      await notify(id);
    } catch (error) {
      skipped.push({ id, reason: `notify-failed: ${error?.code ?? error?.message ?? error}` });
    }
  }

  return {
    ok: true,
    mode,
    moved,
    deleted,
    pruned: pruneOnly,
    skipped,
    trashDir: moved.length > 0 ? trashDir : null,
    bytesFreed:
      moved.reduce((sum, row) => sum + directoryBytes(row.to), 0) +
      deleted.reduce((sum, row) => sum + row.bytes, 0),
  };
}

/** JSON helper shared by both routes. */
function sendJson(response, status, payload) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(JSON.stringify(payload));
}

/** Read a small JSON request body, rejecting anything over 64 KiB. */
function readBody(request) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = [];
    let size = 0;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > 64 * 1024) {
        rejectBody(new Error('请求体过大'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      if (chunks.length === 0) return resolveBody({});
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        rejectBody(new Error('请求体不是合法 JSON'));
      }
    });
    request.on('error', rejectBody);
  });
}

/** True for the WebServer's duplicate-route rejection. */
function isDuplicateRouteError(error) {
  return /^webserver: duplicate (?:exact|prefix) route /.test(String(error?.message ?? error));
}

/**
 * Register one route so that unloading the plugin releases it.
 *
 * Releases 0.2.2 and earlier registered these paths without tying them to the
 * plugin scope. Those registrations survive an in-place update and make every
 * subsequent activation fail with "duplicate exact route" until the Host
 * process restarts. Since the old handlers serve the same URLs, keep the
 * already-registered route for this process rather than leaving the whole
 * plugin inactive; the next start installs the current handlers with proper
 * ownership.
 */
function ownRoute(ctx, route, label) {
  try {
    ctx.effect(() => ctx.webServer.register(route), label);
  } catch (error) {
    if (!isDuplicateRouteError(error)) throw error;
    ctx.logger?.warn?.(
      `archive-cleaner: ${route.path} is still served by an earlier activation; keeping it until DSH restarts`,
    );
  }
}

/** Register the two routes the settings dialog talks to. */
export function apply(ctx) {
  const home = resolveDshHome();
  const registry = ctx.workspaceRegistry;
  // The client session-list layer subscribes to `api-session/removed`
  // (`dsh-api-session-controller` client index) and the Host forwards that event
  // through `dsh-api-remotes`; emitting it drops the cleaned row without restart.
  const notify = (id) => {
    ctx.emit('api-session/removed', id);
  };

  // WebServer routes live for as long as their registration is owned. Without
  // `ctx.effect`, unloading and re-activating the plugin (for example after an
  // update or plugin-manager reload) leaves the old routes behind and the next
  // activation fails with "duplicate exact route". Let the plugin scope own the
  // returned disposers so every re-activation starts from a clean route table.
  ownRoute(
    ctx,
    {
      kind: 'exact',
      path: '/archive-cleaner/list',
      handler: (request, response) => {
        try {
          sendJson(response, 200, listArchivedSessions({ home, registry }));
        } catch (error) {
          sendJson(response, 500, { ok: false, error: String(error?.message ?? error), sessions: [] });
        }
      },
    },
    'archive-cleaner: list route',
  );

  ownRoute(
    ctx,
    {
      kind: 'exact',
      path: '/archive-cleaner/clean',
      handler: async (request, response) => {
        if (request.method !== 'POST') {
          sendJson(response, 405, { ok: false, error: '只接受 POST' });
          return;
        }
        try {
          const body = await readBody(request);
          const ids = Array.isArray(body?.ids) ? body.ids.slice(0, 500).map(String) : [];
          const mode = body?.mode === 'purge' ? 'purge' : 'quarantine';
          sendJson(response, 200, await cleanArchivedSessions({ home, ids, mode, registry, notify }));
        } catch (error) {
          sendJson(response, 400, { ok: false, error: String(error?.message ?? error), moved: [] });
        }
      },
    },
    'archive-cleaner: clean route',
  );
}
