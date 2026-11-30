// Civicord Anna — deterministic answer rendering. Every string on screen
// comes from the committed snapshot (built from mcp/ledger.mjs seatAnswer).
// renderAnswer's signature takes no model string — the route object only
// carries a slug, candidate indexes and a focus enum.

export const HEADER = "Civicord — public record check";

/**
 * renderAnswer(seatDoc, {candidates, focus}, index) → plain data of strings
 * taken ONLY from the snapshot. seatDoc is a seats/<slug>.json object;
 * index is the snapshot index.json (for the audit date label).
 */
export function renderAnswer(seatDoc, route, index) {
  const focus = route?.focus ?? "overview";
  const picked = route?.candidates ?? [];
  const per = seatDoc.perCandidate ?? [];

  const about = [];
  if (picked.length > 0) {
    for (const i of picked) {
      const c = per[i];
      if (c) about.push(`${c.name} (${c.party}) — ${c.story}`);
    }
  } else if (focus === "status") {
    for (const c of per) about.push(`${c.name} (${c.party}) — ${c.story}`);
  }

  // The words block is the snapshot's leadLine verbatim — the same sentence
  // seatAnswer's speech uses, no paraphrase and no composed count line.
  const wordsBlock = focus === "words" && seatDoc.leadLine ? [seatDoc.leadLine] : [];

  return {
    header: HEADER,
    routeLabel: `${seatDoc.seat.name}, ${seatDoc.seat.region}`,
    auditLabel: `Recorded ${index?.auditDate ?? ""}`.trim(),
    speech: seatDoc.speech,
    limits: seatDoc.limits ?? [],
    about,
    words: wordsBlock,
    record: seatDoc.record,
    source: seatDoc.source,
  };
}

/** The same deterministic render, flattened for copy-as-text. */
export function answerAsText(blocks) {
  const lines = [blocks.header, `${blocks.routeLabel} — ${blocks.auditLabel}`, "", blocks.speech, "", "LIMITS"];
  for (const l of blocks.limits) lines.push(`- ${l}`);
  if (blocks.about.length) {
    lines.push("", "ABOUT YOUR QUESTION");
    for (const a of blocks.about) lines.push(`- ${a}`);
  }
  if (blocks.words.length) {
    lines.push("", "WHAT HAPPENED TO THE WORDS");
    for (const w of blocks.words) lines.push(w);
  }
  lines.push("", `Full record: ${blocks.record}`, `Source: ${blocks.source}`);
  return lines.join("\n");
}
