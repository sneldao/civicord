// Civicord Anna — the AI live check. The record above is always the
// committed snapshot; this module adds an OPTIONAL, clearly-labeled,
// ephemeral check of what the sites serve *right now*, run by a host
// agent session (server-side web tools). Its output is model text: it is
// rendered in its own labeled block and NEVER saved — saved answers stay
// snapshot-only.

const MAX_URLS = 6;

/** URLs from the per-candidate stories — each story begins with the URL. */
export function extractUrls(seatDoc) {
  const urls = [];
  for (const c of seatDoc?.perCandidate ?? []) {
    const m = String(c.story ?? "").match(/^https?:\/\/\S+/);
    if (m) urls.push({ url: m[0], name: c.name, outcome: c.outcome });
    if (urls.length >= MAX_URLS) break;
  }
  return urls;
}

/**
 * The prompt is built from snapshot strings; it instructs the agent to
 * observe, never to characterise intent — the same limits the record
 * carries travel into the check.
 */
export function buildCheckPrompt(seatDoc, urls, auditDate) {
  const listed = urls
    .map((u) => `- ${u.url} (candidate: ${u.name}; audit recorded: ${u.outcome})`)
    .join("\n");
  return `You are checking, right now, the UK campaign websites listed below. A point-in-time audit recorded each site on ${auditDate}; your job is to report what each URL serves today so a human can compare.

Rules:
- Fetch each URL once. For each, report on one line that STARTS with the exact URL you fetched, then what it returns now (HTTP status, redirect target, or the error you got), then in one short sentence what the page currently is.
- Report only what you observe. Never speculate about intent, motives, or why anything changed. Never call a change deliberate, deleted, or hidden.
- If a fetch fails or is blocked, say exactly how it failed and stop for that URL.
- No date claims you cannot verify from the fetches. Plain text only, at most ${MAX_URLS} lines.

URLS
${listed}`;
}

/**
 * The grounding gate (Brume rounds 4–6 lesson: never render a "fact the
 * model invented"). Only lines that BEGIN with one of the recorded URLs
 * render — a line about anything else, no matter how plausible, is
 * withheld. Weaker than Doorknock's excerpt-gate (we cannot see the fetched
 * pages), but it keeps invented claims off the screen.
 */
export function gateLiveCheck(text, urls) {
  const allowed = (urls ?? []).map((u) => String(u.url ?? u));
  const keep = [];
  for (const line of String(text ?? "").split("\n")) {
    const t = line.trim();
    if (!t) continue;
    if (allowed.some((u) => t === u || t.startsWith(u))) keep.push(t);
  }
  return keep;
}

/**
 * Runs the live check on a host agent session (submode "auto" — the host's
 * curated tool list, incl. server-side web tools). Streams tokens to
 * onToken as they arrive; resolves with the full text.
 */
export async function runLiveCheck(anna, seatDoc, auditDate, { onToken } = {}) {
  const urls = extractUrls(seatDoc);
  if (!urls.length) throw new Error("no site URL is recorded for this seat");
  if (!anna?.agent?.session) throw new Error("live checks need a host agent session");

  const sess = await anna.agent.session({ submode: "auto" });
  const stream = sess.run({ content: buildCheckPrompt(seatDoc, urls, auditDate ?? "") });
  let text = "";
  for await (const frame of stream) {
    if (frame?.event === "sse") {
      const delta = frame.choices?.[0]?.delta;
      if (delta?.content) {
        text += delta.content;
        onToken?.(delta.content);
      }
    } else if (frame?.event === "error") {
      const msg = frame.error?.message ?? frame.error?.code ?? "agent error";
      throw new Error(String(msg));
    } else if (frame?.event === "end") {
      break;
    }
  }
  return text;
}
