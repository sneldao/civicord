// In-memory fake host for node tests — mirrors the SDK call shapes:
// storage.get → {value, exists}, storage.set → {etag}, storage.list →
// {items:[{key}], next_cursor}, web.search → {results:[…]}, llm.complete →
// {content:{text}, stopReason, usage}.

export function fakeAnna({ search, llm, agent, fetchPage } = {}) {
  const store = new Map();
  const calls = { search: [], llm: [], set: [], get: [], agent: [], runs: [] };

  const anna = {
    store,
    calls,
    storage: {
      get: async ({ key }) => {
        calls.get.push(key);
        return {
          value: store.has(key) ? store.get(key) : null,
          exists: store.has(key),
          etag: null,
        };
      },
      set: async ({ key, value }) => {
        calls.set.push(key);
        store.set(key, value);
        return { etag: "fake-etag" };
      },
      list: async ({ prefix } = {}) => ({
        items: [...store.keys()]
          .filter((k) => !prefix || k.startsWith(prefix))
          .map((key) => ({ key })),
        next_cursor: null,
      }),
    },
    web: {
      search: async (args) => {
        calls.search.push(args);
        return search ? search(args) : { results: [] };
      },
      // fake of the host-managed fetch (web/fetch, SDK v0.13.0): called with
      // { urls: [...] } and returns { results: [{ url, text }] }.
      fetch: async (args) => {
        calls.fetch = calls.fetch || [];
        calls.fetch.push(args);
        const url = args?.urls?.[0];
        const page = fetchPage ? fetchPage(args) : null;
        if (page == null) return { ok: false, error: { code: "not_found" } };
        return { ok: true, result: { results: [{ url, text: page }] } };
      },
    },
    llm: {
      complete: async (req) => {
        calls.llm.push(req);
        return llm ? llm(req) : { content: { type: "text", text: "{}" }, stopReason: "endTurn" };
      },
    },
    agent: {
      // Minimal fake of the host agent-session surface (docs/apps/llm-and-agent.md):
      // session({...}) → { run({content}) → async iterable of frames }.
      session: async ({ submode } = {}) => {
        calls.agent.push({ submode });
        return {
          appSessionUuid: "fake-session",
          run: ({ content }) => {
            calls.runs.push(content);
            const frames = agent
              ? agent(content)
              : [{ event: "end" }];
            return (async function* () {
              for (const f of frames) yield f;
            })();
          },
        };
      },
    },
    window: { set_title: async () => ({}) },
    entryPayload: null,
    on: () => {},
  };
  return anna;
}
