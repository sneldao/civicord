import process from "node:process";
import OpenAI from "openai";
import generated from "./generated/morning-data.mjs";
import { getDatabase } from "@netlify/database";

export const config = { path: "/api/morning-brief" };

const MODEL_CHAIN = (process.env.MORNING_MODELS || "gpt-6.1-sol,gpt-5.4-mini")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);
const MAX_BODY = 4096;
const RATE_MAX = 8;
const RATE_WINDOW = 60 * 60 * 1000;
const hits = new Map();

function rateLimited(ip) {
  const now = Date.now();
  if (hits.size > 2000) hits.clear();
  const h = hits.get(ip);
  if (!h || now > h.reset) {
    hits.set(ip, { n: 1, reset: now + RATE_WINDOW });
    return false;
  }
  h.n += 1;
  return h.n > RATE_MAX;
}

function mapDbRow(row) {
  if (!row) return null;
  return {
    key: row.row_key,
    personId: row.person_id,
    name: row.person_name,
    party: row.party,
    post: row.post,
    url: row.url,
    sourceHost: row.source_host,
    finalUrl: row.final_url,
    currentHost: row.current_host,
    priorStatus: row.prior_status,
    currentStatus: row.current_status,
    priorFinalUrl: row.prior_final_url,
    priorRedirected: row.prior_redirected,
    currentRedirected: row.current_redirected,
    priorNameFound: row.prior_name_found,
    currentNameFound: row.current_name_found,
    transition: row.transition,
    reviewClass: row.review_class,
    score: row.score,
    checkedAt: row.checked_at,
    statusCode: row.status_code,
    charCount: row.char_count,
    elapsedMs: row.elapsed_ms,
    error: row.error,
    hostChanged: row.host_changed,
    finalChanged: row.final_changed,
    redirectChanged: row.redirect_changed,
    reasons: String(row.reasons || "").split("; ").filter(Boolean),
  };
}

function bundledRow(key) {
  return generated.rows.find((row) => row.key === key) ?? null;
}

async function database() {
  try {
    return getDatabase();
  } catch {
    return null;
  }
}

async function databaseRow(db, key) {
  if (!db) return null;
  try {
    const rows = await db.sql`SELECT * FROM morning_rows WHERE row_key = ${key} LIMIT 1`;
    return mapDbRow(rows[0]);
  } catch {
    return null;
  }
}

async function cachedBrief(db, key) {
  if (!db) return null;
  try {
    const rows = await db.sql`SELECT * FROM morning_briefs WHERE row_key = ${key} LIMIT 1`;
    const row = rows[0];
    if (!row) return null;
    return {
      brief: typeof row.brief === "string" ? JSON.parse(row.brief) : row.brief,
      validation: typeof row.validation === "string" ? JSON.parse(row.validation) : row.validation,
      model: row.model,
      inputTokens: row.input_tokens,
      outputTokens: row.output_tokens,
      latencyMs: row.latency_ms,
      createdAt: row.created_at,
    };
  } catch {
    return null;
  }
}

async function cacheBrief(db, key, brief, validation, provenance) {
  if (!db) return false;
  try {
    await db.sql`
      INSERT INTO morning_briefs (row_key, brief, validation, model, input_tokens, output_tokens, latency_ms)
      VALUES (${key}, ${JSON.stringify(brief)}, ${JSON.stringify(validation)}, ${provenance.model}, ${provenance.inputTokens}, ${provenance.outputTokens}, ${provenance.latencyMs})
      ON CONFLICT (row_key) DO NOTHING
    `;
    return true;
  } catch {
    return false;
  }
}

function evidencePacket(row) {
  return [
    {
      evidenceId: "source_url",
      label: "Original campaign URL",
      value: row.url,
    },
    {
      evidenceId: "prior_state",
      label: "Prior published audit state",
      value: {
        status: row.priorStatus,
        finalUrl: row.priorFinalUrl,
        redirected: row.priorRedirected,
        candidateNameFound: row.priorNameFound,
      },
    },
    {
      evidenceId: "current_state",
      label: "December 2026 refresh state",
      value: {
        status: row.currentStatus,
        statusCode: row.statusCode,
        finalUrl: row.finalUrl,
        redirected: row.currentRedirected,
        candidateNameFound: row.currentNameFound,
        checkedAt: row.checkedAt,
      },
    },
    {
      evidenceId: "transition",
      label: "Observed transition",
      value: {
        transition: row.transition,
        reasons: row.reasons,
        reviewClass: row.reviewClass,
        priorityScore: row.score,
      },
    },
    {
      evidenceId: "fetch_metadata",
      label: "Fetch metadata",
      value: {
        sourceHost: row.sourceHost,
        currentHost: row.currentHost,
        hostChanged: row.hostChanged,
        finalChanged: row.finalChanged,
        redirectChanged: row.redirectChanged,
        normalizedCharacters: row.charCount,
        elapsedMs: row.elapsedMs,
        error: row.error,
      },
    },
    {
      evidenceId: "methodology_caveat",
      label: "Methodology caveat",
      value: "Operational fetch evidence only. It is not proof of intent, permanence, removal, or wrongdoing. Robot denials may reflect bot protection. Human review is required.",
    },
  ];
}

function systemPrompt() {
  return `You are the evidence briefing engine for Civicord Morning Ledger, a civic data work tool.

Write for a journalist or campaign researcher deciding what to inspect first. Be precise, neutral, and useful. Never infer motive. Never say a campaign deliberately hid, removed, or misleadingly changed material. Treat robot_denied as an access-control signal, not disappearance. Treat a redirect/host change as a review signal requiring inspection.

Return ONLY valid JSON with this exact shape:
{
  "headline": "short neutral headline, max 90 chars",
  "summary": "one paragraph, max 90 words",
  "whatChanged": ["grounded bullet", "grounded bullet"],
  "whyItMatters": "one short paragraph explaining research value without accusing anyone",
  "verificationSteps": ["specific next check", "specific next check", "specific next check"],
  "uncertainties": ["important uncertainty", "important uncertainty"],
  "citations": [
    {"claim":"exact claim being supported","evidenceIds":["prior_state"],"note":"why this evidence supports it"}
  ]
}

Rules:
- Every substantive factual claim in whatChanged and summary must appear in at least one citation.
- evidenceIds may only use ids supplied in the evidence packet.
- Do not invent URLs, dates, quotes, parties, constituencies, or political context.
- Mention uncertainty explicitly where the fetch evidence is insufficient.
- Keep the complete output under 420 words.`;
}

function validateBrief(brief, packet) {
  const allowed = new Set(packet.map((e) => e.evidenceId));
  const problems = [];
  const citations = Array.isArray(brief?.citations) ? brief.citations : [];
  if (!brief || typeof brief !== "object") problems.push("brief is not an object");
  if (!brief?.headline) problems.push("missing headline");
  if (!Array.isArray(brief?.whatChanged) || brief.whatChanged.length === 0) problems.push("missing whatChanged");
  if (citations.length === 0) problems.push("no citations returned");
  citations.forEach((citation, index) => {
    const ids = Array.isArray(citation?.evidenceIds) ? citation.evidenceIds : [];
    if (!ids.length) problems.push(`citation ${index + 1} has no evidenceIds`);
    for (const id of ids) {
      if (!allowed.has(id)) problems.push(`citation ${index + 1} uses unknown evidenceId ${id}`);
    }
  });
  const joined = JSON.stringify(brief ?? {}).toLowerCase();
  for (const phrase of ["deliberately removed", "intentionally hid", "cover-up", "cover up", "proves intent"]) {
    if (joined.includes(phrase)) problems.push(`unverified intent language: ${phrase}`);
  }
  return {
    status: problems.length ? "needs-review" : "grounded",
    problems,
    citationCount: citations.length,
    allowedEvidenceIds: [...allowed],
  };
}

async function callModel(row, packet) {
  const client = new OpenAI();
  const input = [
    "Evidence packet JSON:",
    JSON.stringify({
      candidate: {
        name: row.name,
        party: row.party,
        post: row.post,
        personId: row.personId,
      },
      evidence: packet,
    }, null, 2),
  ].join("\n");

  let lastError = null;
  for (const model of MODEL_CHAIN) {
    try {
      const completion = await client.chat.completions.create({
        model,
        messages: [
          { role: "system", content: systemPrompt() },
          { role: "user", content: input },
        ],
        response_format: { type: "json_object" },
      });
      const text = completion.choices?.[0]?.message?.content ?? "";
      return {
        model: completion.model || model,
        text,
        inputTokens: completion.usage?.prompt_tokens ?? null,
        outputTokens: completion.usage?.completion_tokens ?? null,
      };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError ?? new Error("No model in chain succeeded");
}

const json = (body, status = 200) => Response.json(body, {
  status,
  headers: { "cache-control": "no-store" },
});

export default async (req, context) => {
  if (req.method !== "POST") return json({ ok: false, error: "POST required" }, 405);
  const ip = context?.ip || req.headers.get("x-forwarded-for") || "unknown";
  if (rateLimited(ip)) return json({ ok: false, error: "Rate limit reached. The demo allows eight generated briefs per hour." }, 429);

  const length = Number(req.headers.get("content-length") || 0);
  if (length > MAX_BODY) return json({ ok: false, error: "Request too large" }, 413);
  let input;
  try {
    input = await req.json();
  } catch {
    return json({ ok: false, error: "Invalid JSON" }, 400);
  }
  const key = typeof input?.key === "string" ? input.key.slice(0, 120) : "";
  if (!/^[A-Za-z0-9:_-]+$/.test(key)) return json({ ok: false, error: "A valid morning row key is required" }, 400);

  const started = Date.now();
  const db = await database();
  let dataSource = "bundled-snapshot";
  let row = await databaseRow(db, key);
  if (row) dataSource = "netlify-database";
  if (!row) row = bundledRow(key);
  if (!row) return json({ ok: false, error: "Unknown morning row" }, 404);

  const cached = await cachedBrief(db, key);
  if (cached) {
    return json({
      ok: true,
      row,
      brief: cached.brief,
      validation: cached.validation,
      provenance: {
        dataSource,
        cacheHit: true,
        cacheWrite: true,
        model: cached.model,
        inputTokens: cached.inputTokens,
        outputTokens: cached.outputTokens,
        latencyMs: cached.latency_ms ?? cached.latencyMs ?? null,
        generatedAt: cached.createdAt ?? null,
        primitiveNote: "Brief served from Netlify Database cache; original generation used Netlify AI Gateway.",
      },
    });
  }

  if (!process.env.OPENAI_BASE_URL || !process.env.OPENAI_API_KEY) {
    return json({
      ok: false,
      error: "Netlify AI Gateway credentials are not present in this runtime. Deploy on a credit-based Netlify team and ensure AI features are enabled.",
    }, 503);
  }

  const packet = evidencePacket(row);
  try {
    const result = await callModel(row, packet);
    let brief;
    try {
      brief = JSON.parse(result.text);
    } catch {
      return json({ ok: false, error: "Model returned non-JSON output", raw: result.text.slice(0, 1000) }, 502);
    }
    const validation = validateBrief(brief, packet);
    const latencyMs = Date.now() - started;
    const provenance = {
      dataSource,
      cacheHit: false,
      cacheWrite: false,
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      latencyMs,
      generatedAt: new Date().toISOString(),
      primitiveNote: "Brief generated through Netlify AI Gateway using server-side evidence rows.",
    };
    provenance.cacheWrite = await cacheBrief(db, key, brief, validation, provenance);
    return json({ ok: true, row, brief, validation, provenance });
  } catch (error) {
    return json({
      ok: false,
      error: `AI Gateway generation failed: ${error instanceof Error ? error.message : String(error)}`,
    }, 502);
  }
};
