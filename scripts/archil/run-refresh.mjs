#!/usr/bin/env node
import * as archil from "disk";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { flattenCandidates, shardTargets, shardToJsonl, shardStats } from "./refresh-lib.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");

function loadDotenv(file) {
  return readFile(file, "utf8")
    .then((text) => {
      for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
        const index = trimmed.indexOf("=");
        const key = trimmed.slice(0, index).trim();
        const value = trimmed.slice(index + 1).trim().replace(/^['"]|['"]$/g, "");
        if (key && process.env[key] === undefined) process.env[key] = value;
      }
    })
    .catch(() => {});
}

function utcRunId(date = new Date()) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function shellQuote(value) {
  return `'${String(value).replaceAll("'", `'\\''`)}'`;
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

function decode(bytes) {
  return new TextDecoder().decode(bytes);
}

function boolValue(value) {
  return value === true || value === "True" || value === "true";
}

function mdEscape(value) {
  return String(value ?? "").replaceAll("|", "\\|").replaceAll("\n", " ");
}

function transitionCounts(rows) {
  const counts = new Map();
  for (const row of rows) {
    for (const subject of row.subjects ?? []) {
      const before = subject.prior?.status_class || "unrecorded";
      const after = row.status_class || "unknown";
      const key = `${before} -> ${after}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function changedSubjects(rows) {
  const changed = [];
  for (const row of rows) {
    for (const subject of row.subjects ?? []) {
      const prior = subject.prior ?? {};
      const statusChanged = prior.status_class && prior.status_class !== row.status_class;
      const finalChanged = prior.final_url && row.final_url && prior.final_url !== row.final_url;
      const redirectChanged = prior.redirected !== undefined && Boolean(prior.redirected) !== boolValue(row.redirected);
      if (statusChanged || finalChanged || redirectChanged) {
        changed.push({
          url: row.url,
          person_id: subject.person_id,
          person_name: subject.person_name,
          prior_status: prior.status_class || "unrecorded",
          status_class: row.status_class,
          status_code: row.status_code,
          final_url: row.final_url,
          error: row.error,
          change: [
            statusChanged ? `status ${prior.status_class} → ${row.status_class}` : "",
            finalChanged ? "final URL changed" : "",
            redirectChanged ? "redirect state changed" : "",
          ].filter(Boolean).join("; "),
        });
      }
    }
  }
  return changed;
}

function buildDigest({ runId, diskId, rows, shards, summary }) {
  const transitions = transitionCounts(rows);
  const changes = changedSubjects(rows);
  const statusLines = Object.entries(summary.status_counts)
    .sort((a, b) => b[1] - a[1])
    .map(([status, count]) => `| ${status} | ${count} |`)
    .join("\n");
  const transitionLines = transitions.slice(0, 16)
    .map(([transition, count]) => `| ${transition} | ${count} |`)
    .join("\n");
  const changeLines = changes.slice(0, 40)
    .map((row) => `| ${mdEscape(row.person_name)} | ${mdEscape(row.url)} | ${mdEscape(row.change)} | ${mdEscape(row.final_url)} |`)
    .join("\n");
  return `# Civicord evidence refresh — ${runId}

Archil disk: \`${diskId}\`
Unique URLs fetched once: **${rows.length}**
Candidate URL rows represented: **${summary.subject_rows}**
Host-aware shards: **${shards.length}**
Normalized text bodies stored: **${summary.bodies_stored}**

This digest compares the new Archil refresh with the prior published audit state.
It is an operational worklist, not a claim of permanence: every row should be
read through the methodology and caveats in the canonical Civicord record.

## New status counts (unique URLs)

| Status class | URLs |
| --- | ---: |
${statusLines}

## Subject-level transitions from the prior audit

| Transition | Candidate rows |
| --- | ---: |
${transitionLines}

## First changed rows to review

| Candidate | URL | What changed | Final URL now |
| --- | --- | --- | --- |
${changeLines || "| — | — | No changed rows in this bounded run | — |"}
`;
}

async function main() {
  await loadDotenv(path.join(repoRoot, ".env"));
  const { values } = parseArgs({
    options: {
      "disk-name": { type: "string", default: "civicord-evidence-refresh" },
      seed: { type: "string", default: path.join(repoRoot, "frontend/src/data/candidates.json") },
      "run-id": { type: "string", default: utcRunId() },
      shards: { type: "string", default: "48" },
      parallel: { type: "string", default: "8" },
      limit: { type: "string" },
      concurrency: { type: "string", default: "5" },
      timeout: { type: "string", default: "12" },
      "skip-exec": { type: "boolean", default: false },
      "merge-only": { type: "boolean", default: false },
      "local-dir": { type: "string" },
    },
  });

  if (!process.env.ARCHIL_API_KEY) throw new Error("ARCHIL_API_KEY is not set");
  if (!process.env.ARCHIL_REGION) throw new Error("ARCHIL_REGION is not set");

  const runId = String(values["run-id"]).replace(/[^A-Za-z0-9_.-]/g, "-");
  const prefix = `civicord-refresh/${runId}`;
  const diskName = values["disk-name"];
  const seedPath = path.resolve(values.seed);
  const localDir = path.resolve(values["local-dir"] ?? path.join(repoRoot, "data/out", `archil_refresh_${runId}`));
  const shardCount = Number(values.shards);
  const parallel = Number(values.parallel);
  const workerConcurrency = Number(values.concurrency);
  const workerTimeout = Number(values.timeout);
  const limit = values.limit ? Number(values.limit) : null;
  const mergeOnly = values["merge-only"];

  const disks = await archil.listDisks();
  const disk = disks.find((item) => item.name === diskName) ?? (await archil.createDisk({ name: diskName })).disk;

  const candidates = JSON.parse(await readFile(seedPath, "utf8"));
  let targets = flattenCandidates(candidates);
  if (limit) targets = targets.slice(0, limit);
  const shards = shardTargets(targets, shardCount);
  const stats = shardStats(shards);
  const checkedAt = new Date().toISOString().slice(0, 10);

  console.log(`[prepare] disk=${disk.id} run=${runId} targets=${targets.length} shards=${shards.length} maxShard=${stats.maxTargets}`);

  const inputManifest = {
    run_id: runId,
    created_at: new Date().toISOString(),
    disk_id: disk.id,
    disk_name: disk.name,
    seed: path.relative(repoRoot, seedPath),
    unique_urls: targets.length,
    shards: shards.map((shard) => ({ name: shard.name, targets: shard.targets.length, hosts: shard.hosts.length })),
    worker: {
      concurrency: workerConcurrency,
      timeout_seconds: workerTimeout,
      protocol: "recrawl-v1",
      dependencies: { httpx: "0.28.1", trafilatura: "2.0.0" },
    },
    crawl_etiquette: [
      "unique URLs fetched once per run even when shared by several candidates",
      "host-aware shard assignment keeps a host inside one worker",
      "robots.txt is checked by civicord.recrawl",
      "normalized text only; raw HTML is not retained",
    ],
  };
  const sourceRoot = `/mnt/archil/${prefix}/code/civicord-src`;
  if (!mergeOnly) {
    await disk.putObject(`${prefix}/input/run-manifest.json`, JSON.stringify(inputManifest, null, 2), "application/json");
    await disk.putObject(`${prefix}/code/worker.py`, await readFile(path.join(repoRoot, "scripts/archil/worker.py"), "utf8"), "text/x-python");

    const civicordSourceDir = path.join(repoRoot, "src/civicord");
    const sourceFiles = (await readdir(civicordSourceDir)).filter((file) => file.endsWith(".py")).sort();
    await mapLimit(sourceFiles, 6, async (file) => {
      const body = await readFile(path.join(civicordSourceDir, file), "utf8");
      await disk.putObject(`${prefix}/code/civicord-src/civicord/${file}`, body, "text/x-python");
    });
    await mapLimit(shards, 8, async (shard) => {
      await disk.putObject(`${prefix}/input/${shard.name}.jsonl`, shardToJsonl(shard), "application/jsonl");
    });
    console.log(`[upload] codeFiles=${sourceFiles.length} inputShards=${shards.length}`);

    const setupCommand = [
      "set -e",
      "mkdir -p /mnt/archil/vendor",
      "if [ ! -f /mnt/archil/vendor/.civicord-ready-v1 ]; then python3 -m pip install --quiet --target /mnt/archil/vendor 'httpx==0.28.1' 'trafilatura==2.0.0' && touch /mnt/archil/vendor/.civicord-ready-v1; fi",
      `PYTHONPATH=/mnt/archil/vendor:${sourceRoot} CIVICORD_SRC=${sourceRoot} python3 -c "import httpx, trafilatura, civicord.recrawl; print('worker environment ready', httpx.__version__)"`,
    ].join("\n");
    const setup = await disk.exec(setupCommand);
    console.log(`[setup] exit=${setup.exitCode} ${setup.stdout.trim()}`);
    if (setup.exitCode !== 0) {
      throw new Error(`dependency setup failed: ${setup.stderr.slice(-1000)}`);
    }
  }

  let shardResults = [];
  if (!values["skip-exec"] && !mergeOnly) {
    let finished = 0;
    shardResults = await mapLimit(shards, parallel, async (shard) => {
      const outputKey = `${prefix}/output/${shard.name}/${shard.name}.results.jsonl`;
      const shardPath = `/mnt/archil/${prefix}/input/${shard.name}.jsonl`;
      const outputPath = `/mnt/archil/${outputKey}`;
      const pagesPath = `/mnt/archil/${prefix}/output/${shard.name}/pages`;
      const command = [
        "cd /mnt/archil",
        `PYTHONPATH=/mnt/archil/vendor:${sourceRoot} CIVICORD_SRC=${sourceRoot} python3 ${shellQuote(`/mnt/archil/${prefix}/code/worker.py`)} --shard ${shellQuote(shardPath)} --output ${shellQuote(outputPath)} --pages-dir ${shellQuote(pagesPath)} --checked-at ${shellQuote(checkedAt)} --concurrency ${workerConcurrency} --timeout ${workerTimeout}`,
      ].join(" && ");
      const started = Date.now();
      let execResult;
      let exception = "";
      try {
        execResult = await disk.exec(command);
      } catch (error) {
        exception = `${error.name}: ${error.message}`;
      }
      const outputExists = await disk.objectExists(outputKey).catch(() => false);
      const elapsedMs = Date.now() - started;
      finished += 1;
      const ok = execResult?.exitCode === 0 && outputExists;
      console.log(`[exec ${finished}/${shards.length}] ${shard.name} ok=${ok} exit=${execResult?.exitCode ?? "exception"} targets=${shard.targets.length} ms=${elapsedMs}`);
      return {
        shard: shard.name,
        targets: shard.targets.length,
        ok,
        exit_code: execResult?.exitCode ?? null,
        output_exists: outputExists,
        elapsed_ms: elapsedMs,
        stdout: execResult?.stdout?.slice(-1000) ?? "",
        stderr: execResult?.stderr?.slice(-1000) ?? "",
        exception,
      };
    });
  }

  const listing = await disk.listObjects(`${prefix}/output/`, { recursive: true });
  const resultKeys = listing.objects.map((object) => object.key).filter((key) => key.endsWith(".results.jsonl")).sort();
  const errorKeys = listing.objects.map((object) => object.key).filter((key) => key.endsWith(".worker-error.json")).sort();
  const rows = [];
  for (const key of resultKeys) {
    const text = decode(await disk.getObject(key));
    for (const line of text.split(/\r?\n/)) {
      if (line.trim()) rows.push(JSON.parse(line));
    }
  }
  rows.sort((a, b) => String(a.shard).localeCompare(String(b.shard)) || String(a.url).localeCompare(String(b.url)));
  const workerErrors = [];
  for (const key of errorKeys) {
    try {
      workerErrors.push({ key, ...JSON.parse(decode(await disk.getObject(key))) });
    } catch {
      workerErrors.push({ key, error: "unparseable worker error object" });
    }
  }

  let priorSummary = {};
  if (mergeOnly) {
    try {
      priorSummary = JSON.parse(decode(await disk.getObject(`${prefix}/merged/summary.json`)));
    } catch {}
  }

  const statusCounts = {};
  const subjectRows = rows.reduce((sum, row) => sum + (row.subjects?.length ?? 0), 0);
  for (const row of rows) statusCounts[row.status_class || "unknown"] = (statusCounts[row.status_class || "unknown"] ?? 0) + 1;
  const transitions = Object.fromEntries(transitionCounts(rows));
  const changes = changedSubjects(rows);
  const bodiesStored = rows.filter((row) => row.file).length;
  const missingShards = shardResults.filter((result) => !result.ok).map((result) => result.shard);

  const summary = {
    run_id: runId,
    completed_at: new Date().toISOString(),
    disk_id: disk.id,
    disk_name: disk.name,
    archil_region: process.env.ARCHIL_REGION,
    seed: path.relative(repoRoot, seedPath),
    unique_urls_requested: targets.length,
    unique_urls_returned: rows.length,
    subject_rows: subjectRows,
    shards_requested: shards.length,
    shards_returned: resultKeys.length,
    missing_shards: mergeOnly ? (priorSummary.missing_shards ?? missingShards) : missingShards,
    worker_errors: workerErrors,
    status_counts: statusCounts,
    transitions,
    changed_subject_rows: changes.length,
    bodies_stored: bodiesStored,
    robot_denied: statusCounts.robot_denied ?? 0,
    shard_results: mergeOnly ? (priorSummary.shard_results ?? shardResults) : shardResults,
    artifact_keys: {
      input_manifest: `${prefix}/input/run-manifest.json`,
      evidence_jsonl: `${prefix}/merged/evidence-refresh.jsonl`,
      summary_json: `${prefix}/merged/summary.json`,
      steward_digest: `${prefix}/merged/steward-digest.md`,
    },
  };
  const digest = buildDigest({ runId, diskId: disk.id, rows, shards, summary });
  const evidenceJsonl = rows.map((row) => JSON.stringify(row)).join("\n") + (rows.length ? "\n" : "");

  await disk.putObject(`${prefix}/merged/evidence-refresh.jsonl`, evidenceJsonl, "application/jsonl");
  await disk.putObject(`${prefix}/merged/summary.json`, JSON.stringify(summary, null, 2), "application/json");
  await disk.putObject(`${prefix}/merged/steward-digest.md`, digest, "text/markdown");
  await mkdir(localDir, { recursive: true });
  await writeFile(path.join(localDir, "evidence-refresh.jsonl"), evidenceJsonl);
  await writeFile(path.join(localDir, "summary.json"), JSON.stringify(summary, null, 2));
  await writeFile(path.join(localDir, "steward-digest.md"), digest);

  console.log(`[merge] rows=${rows.length}/${targets.length} subjects=${subjectRows} bodies=${bodiesStored} changed=${changes.length} errors=${workerErrors.length}`);
  console.log(`[status] ${Object.entries(statusCounts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}=${v}`).join(" ")}`);
  console.log(`[artifacts] disk=${disk.id} prefix=${prefix} local=${localDir}`);
  if (rows.length !== targets.length || workerErrors.length || missingShards.length) {
    process.exitCode = 2;
  }
}

main().catch((error) => {
  console.error(`[fatal] ${error.stack || error}`);
  process.exitCode = 1;
});
