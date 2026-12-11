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
      // Production web.fetch wire shape (docs/design/app-web-search.md §2),
      // mirrored from anna-app-runtime-local web_local.py:
      //   {urls, max_chars?} → {pages:[{url, ok, final_url, title, content,
      //   truncated, error}], quota_consumed}
      // v0.3.2's fake used {result:{results:[{url,text}]}} — an invented
      // shape that agreed with the app's bug. Do not change this back.
      fetch: async (args, opts) => {
        calls.fetch = calls.fetch || [];
        calls.fetchOpts = calls.fetchOpts || [];
        calls.fetch.push(args);
        calls.fetchOpts.push(opts);
        const url = args?.urls?.[0];
        const page = fetchPage ? await fetchPage(args) : null;
        if (page == null) return { ok: false, error: { code: "not_found" } };
        if (page && typeof page === "object" && page.error) {
          return {
            pages: [
              { url, ok: false, final_url: url, title: null, content: null, truncated: false, error: page.error },
            ],
            quota_consumed: 0,
          };
        }
        const content = page && typeof page === "object" ? page.content : page;
        const title = (page && typeof page === "object" && page.title) || null;
        return {
          pages: [{ url, ok: true, final_url: url, title, content, truncated: false, error: null }],
          quota_consumed: 0,
        };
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
