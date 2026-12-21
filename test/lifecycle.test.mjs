import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';

import { apply } from '../index.js';
import { createFakeWorkspaceRegistry } from './fake-workspace-registry.mjs';

/**
 * A minimal Cordis-like scope: `effect` records the disposer returned by its
 * callback, and the fake WebServer rejects duplicate (kind, path) pairs just
 * like the real one. Without plugin-scoped effects, unloading leaves routes
 * registered, so a second activation throws the reported duplicate-route error.
 */
function createScope({ registry = createFakeWorkspaceRegistry() } = {}) {
  const routes = new Map();
  const effects = [];
  const emitted = [];
  const webServer = {
    register(route) {
      const key = `${route.kind} ${route.path}`;
      if (routes.has(key)) {
        throw new Error(`webserver: duplicate exact route "${route.path}"`);
      }
      routes.set(key, route);
      return () => {
        if (routes.get(key) === route) routes.delete(key);
      };
    },
  };
  const ctx = {
    webServer,
    workspaceRegistry: registry,
    emit(event, ...args) {
      emitted.push({ event, args });
    },
    effect(setup) {
      const disposer = setup();
      effects.push(disposer);
      return () => {
        const index = effects.indexOf(disposer);
        if (index !== -1) effects.splice(index, 1);
        disposer?.();
      };
    },
  };
  return {
    ctx,
    webServer,
    routes,
    registry,
    emitted,
    dispose() {
      for (const disposer of effects.splice(0).reverse()) disposer?.();
    },
  };
}

/** Invoke one registered route with a synthetic request and capture its JSON response. */
async function callRoute(route, { method = 'GET', body } = {}) {
  const request = body === undefined
    ? { method }
    : Object.assign(Readable.from([Buffer.from(JSON.stringify(body))]), { method });
  let status = 0;
  let payload = '';
  const response = {
    writeHead(code) {
      status = code;
    },
    end(chunk) {
      payload += chunk ?? '';
    },
  };
  await route.handler(request, response);
  return { status, body: payload === '' ? null : JSON.parse(payload) };
}

test('routes are released with the plugin scope and can be registered again', () => {
  const scope = createScope();
  apply(scope.ctx);
  assert.deepEqual([...scope.routes.keys()].sort(), [
    'exact /archive-cleaner/clean',
    'exact /archive-cleaner/list',
  ]);

  // Simulate a plugin reload/update: the old activation is disposed and the
  // new one runs against the same WebServer.
  scope.dispose();
  assert.equal(scope.routes.size, 0);
  assert.doesNotThrow(() => apply(scope.ctx));
  assert.equal(scope.routes.size, 2);
  scope.dispose();
});

test('stale routes left by an older release do not block activation', () => {
  const scope = createScope();
  // Releases up to 0.2.2 registered routes without an effect, so those survive
  // a hot reload. Mimic that state before the new release activates.
  scope.routes.set('exact /archive-cleaner/list', {
    kind: 'exact',
    path: '/archive-cleaner/list',
    handler: 'older-list-handler',
  });
  scope.routes.set('exact /archive-cleaner/clean', {
    kind: 'exact',
    path: '/archive-cleaner/clean',
    handler: 'older-clean-handler',
  });

  assert.doesNotThrow(() => apply(scope.ctx));
  // The old handlers remain in service until the next process start, and
  // unloading this activation must not remove routes it does not own.
  scope.dispose();
  assert.deepEqual([...scope.routes.keys()].sort(), [
    'exact /archive-cleaner/clean',
    'exact /archive-cleaner/list',
  ]);
  assert.equal(scope.routes.get('exact /archive-cleaner/list').handler, 'older-list-handler');
});

test('only duplicate-route errors are tolerated', () => {
  const scope = createScope();
  scope.webServer.register = () => {
    throw new Error('storage unavailable');
  };
  assert.throws(() => apply(scope.ctx), /storage unavailable/);
});

test('applied routes read the live registry and announce cleaned ids with api-session/removed', async () => {
  const SESSION = 'session-11111111-1111-4111-8111-111111111111';
  const OTHER = 'session-22222222-2222-4222-8222-222222222222';
  const home = mkdtempSync(join(tmpdir(), 'archive-cleaner-routes-'));
  const previous = process.env.DSH_HOME;
  process.env.DSH_HOME = home;
  let scope;
  try {
    mkdirSync(join(home, 'sessions', '--D-demo--', SESSION), { recursive: true });
    writeFileSync(join(home, 'sessions', '--D-demo--', SESSION, 'session.v4.jsonl.zstd'), Buffer.alloc(64, 1));
    mkdirSync(join(home, 'storages'), { recursive: true });
    // A stale profile copy that names a different archived id: the routes must
    // follow the live registry and must not rewrite this file.
    const stale = JSON.stringify({
      global: { archivedSessionIds: [OTHER] },
      tables: { workspaces: { 'w-1': { path: 'D:\\demo', sessionIds: [OTHER] } } },
    });
    writeFileSync(join(home, 'storages', 'workspace.json'), stale);

    const registry = createFakeWorkspaceRegistry({
      archived: [SESSION],
      workspaces: [{ id: 'w-1', path: 'D:\\demo', title: 'demo', sessionIds: [SESSION] }],
    });
    scope = createScope({ registry });
    apply(scope.ctx);

    const listed = await callRoute(scope.routes.get('exact /archive-cleaner/list'));
    assert.equal(listed.status, 200);
    assert.equal(listed.body.ok, true);
    assert.deepEqual(listed.body.sessions.map((row) => row.id), [SESSION]);

    const cleaned = await callRoute(scope.routes.get('exact /archive-cleaner/clean'), {
      method: 'POST',
      body: { ids: [SESSION], mode: 'quarantine' },
    });
    assert.equal(cleaned.status, 200);
    assert.equal(cleaned.body.ok, true);
    assert.deepEqual(cleaned.body.moved.map((row) => row.id), [SESSION]);
    assert.deepEqual(registry.archivedSessionIds, []);
    assert.deepEqual(registry.list()[0].sessionIds, []);
    assert.deepEqual(scope.emitted, [{ event: 'api-session/removed', args: [SESSION] }]);
    assert.equal(readFileSync(join(home, 'storages', 'workspace.json'), 'utf8'), stale);
  } finally {
    scope?.dispose();
    if (previous === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = previous;
    rmSync(home, { recursive: true, force: true });
  }
});
