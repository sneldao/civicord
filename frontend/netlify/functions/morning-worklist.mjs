import generated from "./generated/morning-data.mjs";
import { getDatabase } from "@netlify/database";

export const config = { path: "/api/morning-worklist" };

function mapDbRow(row) {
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

async function databaseWorklist() {
  const db = getDatabase();
  const rows = await db.sql`
    SELECT * FROM morning_rows
    ORDER BY score DESC, person_name ASC
    LIMIT 120
  `;
  const classes = await db.sql`
    SELECT review_class, COUNT(*)::int AS count
    FROM morning_rows
    GROUP BY review_class
  `;
  const total = await db.sql`
    SELECT COUNT(*)::int AS count FROM morning_rows
  `;
  return {
    rows: rows.map(mapDbRow),
    classCounts: Object.fromEntries(classes.map((r) => [r.review_class, r.count])),
    changedRows: total[0]?.count ?? rows.length,
  };
}

function bundledWorklist() {
  return {
    rows: generated.rows.slice(0, 120),
    classCounts: generated.totals.classCounts,
    changedRows: generated.totals.changedRows,
  };
}

export default async () => {
  const started = Date.now();
  let dataSource = "bundled-snapshot";
  let databaseError = null;
  let worklist;
  try {
    worklist = await databaseWorklist();
    dataSource = "netlify-database";
  } catch (error) {
    databaseError = error instanceof Error ? error.message : String(error);
    worklist = bundledWorklist();
  }

  return Response.json({
    ok: true,
    dataSource,
    databaseError: dataSource === "netlify-database" ? null : "database unavailable; bundled immutable snapshot served",
    queryMs: Date.now() - started,
    generatedAt: generated.generatedAt,
    source: generated.source,
    totals: {
      ...generated.totals,
      changedRows: worklist.changedRows,
      classCounts: worklist.classCounts,
    },
    rows: worklist.rows,
  }, {
    headers: {
      "cache-control": "no-store",
    },
  });
};
