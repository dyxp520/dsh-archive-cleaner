/**
 * In-memory stand-in for DSH's live `workspaceRegistry`.
 *
 * The plugin reads the archive/pin sets and workspace membership from the
 * registry and mutates them only through `unarchiveSession`, `unpinSession`, and
 * the owning workspace's `detachSession`. This fake keeps archive membership
 * independent from workspace accounting, just like the real registry, and
 * records every mutation so tests can assert which ids were touched.
 */
export function createFakeWorkspaceRegistry({ archived = [], pinned = [], workspaces = [] } = {}) {
  const state = {
    archived: new Set(archived),
    pinned: new Set(pinned),
    workspaces: workspaces.map(({ id, path, title, sessionIds = [] }) => ({
      id,
      path,
      title,
      sessionIds: new Set(sessionIds),
    })),
    failures: {
      unarchive: new Set(),
      unpin: new Set(),
      detach: new Set(),
    },
  };

  const calls = { unarchive: [], unpin: [], detach: [], list: 0 };

  const entities = state.workspaces.map((workspace) => ({
    id: workspace.id,
    get path() {
      return workspace.path;
    },
    get title() {
      return workspace.title;
    },
    get sessionIds() {
      return [...workspace.sessionIds];
    },
    async detachSession(sessionId) {
      calls.detach.push({ workspaceId: workspace.id, sessionId });
      if (state.failures.detach.has(sessionId)) throw new Error(`detach failed: ${sessionId}`);
      workspace.sessionIds.delete(sessionId);
    },
  }));

  return {
    get archivedSessionIds() {
      return [...state.archived];
    },
    get pinnedSessionIds() {
      return [...state.pinned];
    },
    list() {
      calls.list += 1;
      return entities;
    },
    async unarchiveSession(sessionId) {
      calls.unarchive.push(sessionId);
      if (state.failures.unarchive.has(sessionId)) throw new Error(`unarchive failed: ${sessionId}`);
      state.archived.delete(sessionId);
    },
    async unpinSession(sessionId) {
      calls.unpin.push(sessionId);
      if (state.failures.unpin.has(sessionId)) throw new Error(`unpin failed: ${sessionId}`);
      state.pinned.delete(sessionId);
    },
    calls,
    state,
    setArchived(ids) {
      state.archived = new Set(ids);
    },
    setPinned(ids) {
      state.pinned = new Set(ids);
    },
    setMembers(workspaceId, ids) {
      const workspace = state.workspaces.find((row) => row.id === workspaceId);
      if (workspace === undefined) throw new Error(`unknown workspace: ${workspaceId}`);
      workspace.sessionIds = new Set(ids);
    },
    failOn(operation, id) {
      const failures = state.failures[operation];
      if (failures === undefined) throw new Error(`unknown failure operation: ${operation}`);
      failures.add(id);
    },
  };
}
