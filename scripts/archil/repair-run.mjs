#!/usr/bin/env node
import * as archil from "disk";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");

async function loadDotenv(file) {
  try {
    const text = await readFile(file, "utf8");
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
      const index = trimmed.indexOf("=");
      const key = trimmed.slice(0, index).trim();
      const value = trimmed.slice(index + 1).trim().replace(/^["']|["']$/g, "");
      if (key && process.env[key] === undefined) process.env[key] = value;
    }
  } catch {}
}

const { values } = parseArgs({
  options: {
    "disk-name": { type: "string", default: "civicord-evidence-refresh" },
    "run-id": { type: "string" },
  },
});
if (!values["run-id"]) throw new Error("--run-id is required");
await loadDotenv(path.join(repoRoot, ".env"));
const runId = values["run-id"].replace(/[^A-Za-z0-9_.-]/g, "-");
const prefix = `civicord-refresh/${runId}`;
const disks = await archil.listDisks();
const disk = disks.find((item) => item.name === values["disk-name"]) ?? (await archil.createDisk({ name: values["disk-name"] })).disk;
await disk.putObject(
  `${prefix}/code/repair-name-checks.py`,
  await readFile(path.join(repoRoot, "scripts/archil/repair-name-checks.py"), "utf8"),
  "text/x-python",
);
const command = `python3 '/mnt/archil/${prefix}/code/repair-name-checks.py' --output-root '/mnt/archil/${prefix}/output'`;
const result = await disk.exec(command);
console.log(JSON.stringify({ exitCode: result.exitCode, stdout: result.stdout.trim(), stderr: result.stderr.slice(-500) }, null, 2));
if (result.exitCode !== 0) process.exitCode = 1;
