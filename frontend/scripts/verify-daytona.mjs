#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = path.resolve(frontendDir, "..");
const args = process.argv.slice(2);
const hasFlag = (flag) => args.includes(flag);
const optionValue = (name, fallback = null) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : fallback;
};

const preview = hasFlag("--preview");
const keepSandbox = hasFlag("--keep") || preview;
const includeDist = hasFlag("--dist");
const openNetwork = hasFlag("--open-network");
const noSpot = hasFlag("--no-spot");
const skipInstall = hasFlag("--skip-install");
const commandOverride = optionValue("--command");
const envOverrides = [];
for (let index = 0; index < args.length; index += 1) {
  if (args[index] === "--env" && args[index + 1]) envOverrides.push(args[index + 1]);
}
if (!envOverrides.some((item) => item.startsWith("PUBLIC_CONVEX_URL=")) && process.env.PUBLIC_CONVEX_URL) {
  envOverrides.push(`PUBLIC_CONVEX_URL=${process.env.PUBLIC_CONVEX_URL}`);
}
const lifecycleTimeout = optionValue("--lifecycle-timeout", "45m");
const idleTimeout = optionValue("--idle-timeout", "8m");
const image = optionValue("--image", "node22");
const runId = `${new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}-${randomUUID().slice(0, 8)}`;
const sandboxName = `civicord-verify-${runId}`;

function run(command, argv, options = {}) {
  const result = spawnSync(command, argv, {
    cwd: options.cwd ?? repoRoot,
    env: { ...process.env, ...(options.env ?? {}) },
    input: options.input,
    encoding: options.encoding ?? undefined,
    stdio: options.stdio ?? "inherit",
    shell: false,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${command} ${argv.join(" ")} failed with exit ${result.status}`);
  }
  return result.stdout;
}

function runJson(command, argv, options = {}) {
  const stdout = run(command, argv, { ...options, stdio: "pipe", encoding: "utf8" });
  return JSON.parse(stdout);
}

function gitShortSha() {
  try {
    return execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: repoRoot, encoding: "utf8" }).trim();
  } catch {
    return "nogit";
  }
}

function packageLockHash() {
  const lockPath = path.join(frontendDir, "package-lock.json");
  if (!fs.existsSync(lockPath)) return "nolock";
  return createHash("sha256").update(fs.readFileSync(lockPath)).digest("hex").slice(0, 12);
}

function createWorkspaceTar(tarPath) {
  const excludes = [
    "frontend/node_modules",
    "frontend/dist",
    "frontend/.astro",
    "frontend/.netlify",
    "frontend/.wrangler",
    "frontend/.data",
    "frontend/.env",
    "frontend/.env.local",
    "frontend/.dev.vars",
    "frontend/.DS_Store",
  ];
  const baseArgs = ["-cf", tarPath, ...excludes.flatMap((item) => ["--exclude", item]), "frontend"];
  const first = spawnSync("tar", ["--no-xattrs", ...baseArgs], { cwd: repoRoot, stdio: "pipe" });
  if (first.status === 0) return;
  const fallback = spawnSync("tar", baseArgs, { cwd: repoRoot, stdio: "pipe" });
  if (fallback.status !== 0) {
    throw new Error(`tar workspace failed: ${Buffer.concat([first.stderr, fallback.stderr]).toString()}`);
  }
}

function daytonaArgs(extra = []) {
  return ["--output", "json", ...extra];
}

function createSandbox(sha) {
  const labels = [
    "project=civicord",
    "purpose=frontend-verification",
    `run=${runId}`,
    `gitsha=${sha}`,
    "manager=verify-daytona-script",
  ];
  const networkArgs = openNetwork
    ? []
    : [
        "--allow-domain",
        "registry.npmjs.org",
        "--allow-domain",
        "*.npmjs.org",
        "--allow-domain",
        "*.convex.cloud",
        "--allow-domain",
        "*.convex.dev",
      ];
  const createArgs = daytonaArgs([
    "--image",
    image,
    "--name",
    sandboxName,
    ...labels.flatMap((label) => ["--label", label]),
    "--cpu",
    "2",
    "--cpu-max",
    "2",
    "--memory",
    "4096",
    "--memory-max",
    "4096",
    "--disk",
    "10240",
    "--disk-max",
    "10240",
    "--persistent",
    "--create-ttl",
    "10m",
    "--lifecycle-timeout",
    lifecycleTimeout,
    "--on-lifecycle-timeout",
    "delete",
    "--idle-timeout",
    idleTimeout,
    "--on-idle-timeout",
    "delete",
    "--idempotency-key",
    `civicord-verify-${sha}-${packageLockHash()}-${runId}`,
    ...(noSpot ? [] : ["--spot"]),
    ...networkArgs,
  ]);
  try {
    return runJson("daytona", ["sandbox", "create", ...createArgs]);
  } catch (error) {
    if (noSpot) throw error;
    console.warn("Spot sandbox creation failed; retrying once on the regular tier.");
    const retryArgs = createArgs.filter((value) => value !== "--spot");
    return runJson("daytona", ["sandbox", "create", ...retryArgs]);
  }
}

function execRemote(sandboxId, command, timeout = "10m") {
  run("daytona", [
    "sandbox",
    "exec",
    sandboxId,
    ...envOverrides.flatMap((item) => ["--env", item]),
    "--execution-timeout",
    timeout,
    "--timeout",
    timeout,
    "--shell",
    "--",
    command,
  ]);
}

function deleteSandbox(sandboxId) {
  if (!sandboxId) return;
  try {
    run("daytona", ["sandbox", "delete", sandboxId, "-y", "--timeout", "2m"], { stdio: "pipe" });
  } catch (error) {
    console.warn(`Could not delete sandbox ${sandboxId}; its lifecycle policy will delete it.`, error.message);
  }
}

const startedAt = new Date().toISOString();
const sha = gitShortSha();
let sandbox = null;
let distTar = null;
let workspaceTar = null;
const report = {
  schema: "civicord.daytona-verification/v0",
  startedAt,
  runId,
  gitSha: sha,
  image,
  networkPolicy: openNetwork ? "open" : "restricted-egress",
  envKeys: envOverrides.map((item) => item.split("=", 1)[0]),
  spotRequested: !noSpot,
  lifecycle: {
    timeout: lifecycleTimeout,
    timeoutAction: "delete",
    idleTimeout,
    idleAction: "delete",
  },
  steps: [],
};

try {
  run("daytona", ["--version"], { stdio: "pipe" });
  sandbox = createSandbox(sha);
  const sandboxId = sandbox.id;
  report.sandbox = {
    id: sandboxId,
    name: sandbox.name ?? sandboxName,
    region: sandbox.region ?? null,
    labels: sandbox.labels ?? {},
  };
  console.error(`Daytona sandbox ready: ${sandboxId}`);
  report.steps.push({ name: "create-sandbox", ok: true });

  workspaceTar = path.join(os.tmpdir(), `civicord-frontend-${runId}.tar`);
  createWorkspaceTar(workspaceTar);
  report.steps.push({ name: "package-workspace", ok: true, bytes: fs.statSync(workspaceTar).size });
  run("daytona", ["sandbox", "cp", workspaceTar, `${sandboxId}:/tmp/civicord-frontend.tar`], { stdio: "pipe" });
  report.steps.push({ name: "upload-workspace", ok: true });

  execRemote(sandboxId, "mkdir -p /root/civicord && tar -xf /tmp/civicord-frontend.tar -C /root/civicord && rm /tmp/civicord-frontend.tar", "2m");
  if (!skipInstall) {
    execRemote(sandboxId, "cd /root/civicord/frontend && npm ci --no-audit --no-fund", "6m");
    report.steps.push({ name: "npm-ci", ok: true });
  }

  const remoteCommand = commandOverride ?? "npm run check && npm test";
  execRemote(sandboxId, `cd /root/civicord/frontend && ${remoteCommand}`, "10m");
  report.steps.push({ name: "verify-command", ok: true, command: remoteCommand });

  if (preview) {
    execRemote(
      sandboxId,
      "cd /root/civicord/frontend; npx astro preview stop >/tmp/civicord-preview-stop.log 2>&1 || true; nohup npx astro preview --host 0.0.0.0 --allowed-hosts .vm.rlp.internal,.daytonaproxy03.net --force >/tmp/civicord-preview.log 2>&1 &",
      "30s",
    );
    const exposed = runJson("daytona", ["sandbox", "port", "expose", sandboxId, "4321"]);
    const signed = runJson("daytona", ["sandbox", "port", "preview-url", sandboxId, "4321", "--signed", "--ttl", "30m"]);
    report.preview = {
      port: 4321,
      visibility: exposed.public ? "public" : "private",
      signedUrlExpiresAt: signed.expires_at ?? null,
    };
    console.error(`Private preview URL (expires ${signed.expires_at}): ${signed.url}`);
    report.steps.push({ name: "private-preview", ok: true });
  }

  if (includeDist) {
    execRemote(sandboxId, "cd /root/civicord/frontend && tar -czf /tmp/civicord-dist.tar.gz dist", "3m");
    distTar = path.join(os.tmpdir(), `civicord-dist-${runId}.tar.gz`);
    run("daytona", ["sandbox", "cp", `${sandboxId}:/tmp/civicord-dist.tar.gz`, distTar], { stdio: "pipe" });
    const localDist = path.join(frontendDir, "dist");
    const nextDist = path.join(frontendDir, `.dist-daytona-${runId}`);
    fs.mkdirSync(nextDist, { recursive: true });
    execFileSync("tar", ["-xzf", distTar, "-C", nextDist], { stdio: "inherit" });
    const extracted = path.join(nextDist, "dist");
    if (!fs.existsSync(extracted)) throw new Error("Downloaded dist archive did not contain a dist directory");
    fs.rmSync(localDist, { recursive: true, force: true });
    fs.renameSync(extracted, localDist);
    fs.rmSync(nextDist, { recursive: true, force: true });
    report.steps.push({ name: "download-dist", ok: true, bytes: fs.statSync(distTar).size });
  }

  report.finishedAt = new Date().toISOString();
  report.ok = true;
} catch (error) {
  report.finishedAt = new Date().toISOString();
  report.ok = false;
  report.error = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  if (workspaceTar) fs.rmSync(workspaceTar, { force: true });
  if (distTar) fs.rmSync(distTar, { force: true });
  if (sandbox?.id && !keepSandbox) deleteSandbox(sandbox.id);
  report.deletedSandbox = Boolean(sandbox?.id && !keepSandbox);
  console.error(`\nDaytona verification report:\n${JSON.stringify(report, null, 2)}`);
}
