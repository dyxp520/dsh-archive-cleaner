import assert from 'node:assert/strict';
import test from 'node:test';

import { apply } from '../index.js';

/**
 * A minimal Cordis-like scope: `effect` records the disposer returned by its
 * callback, and the fake WebServer rejects duplicate (kind, path) pairs just
 * like the real one. Without plugin-scoped effects, unloading leaves routes
 * registered, so a second activation throws the reported duplicate-route error.
 */
function createScope() {
  const routes = new Map();
  const effects = [];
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
    routes,
    dispose() {
      for (const disposer of effects.splice(0).reverse()) disposer?.();
    },
  };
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
