import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkAddress,
  checkHost,
  checkMessage,
  extractHosts,
  editDistance,
  alignDiff,
  type Aspirant,
} from "./kenya.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const seed = JSON.parse(readFileSync(path.join(here, "../data/kenya-seed.json"), "utf8"));
const aspirants = seed.aspirants as Aspirant[];

// ── confirmed ─────────────────────────────────────────────────────────────

test("bare host is confirmed", () => {
  const r = checkAddress("davidmaraga.com", aspirants);
  assert.equal(r.state, "confirmed");
  assert.equal(r.host, "davidmaraga.com");
  assert.equal(r.matches[0].aspirant.name, "David Maraga");
});

test("full URL with path is confirmed", () => {
  const r = checkAddress("https://davidmaraga.com/donate?ref=x", aspirants);
  assert.equal(r.state, "confirmed");
  assert.equal(r.host, "davidmaraga.com");
});

test("uppercase and www. are normalised", () => {
  assert.equal(checkAddress("WWW.DAVIDMARAGA.COM", aspirants).state, "confirmed");
  assert.equal(checkAddress("  davidmaraga.com  ", aspirants).state, "confirmed");
});

test("subdomain of a confirmed domain is confirmed", () => {
  const r = checkAddress("donations.davidmaraga.com", aspirants);
  assert.equal(r.state, "confirmed");
  assert.equal(r.host, "donations.davidmaraga.com");
});

test("multi-label suffix domain is confirmed — ppk.co.ke", () => {
  assert.equal(checkAddress("ppk.co.ke", aspirants).state, "confirmed");
  assert.equal(checkAddress("uda.ke", aspirants).state, "confirmed");
});

// ── lookalike rules ───────────────────────────────────────────────────────

test("rule a: confirmed domain nested as whole labels", () => {
  const r = checkHost("davidmaraga.com.evil.com", aspirants);
  assert.equal(r.state, "lookalike");
  assert.equal(r.lookalikeOf?.rule, "nested");
  assert.equal(r.lookalikeOf?.aspirant.name, "David Maraga");
});

test("rule b: same chosen name, different suffix", () => {
  assert.equal(checkHost("davidmaraga.org", aspirants).lookalikeOf?.rule, "suffix");
  assert.equal(checkHost("uda.co.ke", aspirants).lookalikeOf?.rule, "suffix");
});

test("rule c: equal after removing hyphens", () => {
  const r = checkHost("david-maraga.com", aspirants);
  assert.equal(r.state, "lookalike");
  assert.equal(r.lookalikeOf?.rule, "hyphen");
});

test("rule d: confirmed name inside a longer name (label >= 8)", () => {
  assert.equal(checkHost("davidmaraga2027.com", aspirants).lookalikeOf?.rule, "contains");
  assert.equal(checkHost("notdavidmaraga.com", aspirants).state, "lookalike");
  assert.equal(checkHost("donate-davidmaraga.com", aspirants).state, "lookalike");
});

test("rule e: one or two edits away (label >= 6)", () => {
  assert.equal(checkHost("davidmarga.com", aspirants).lookalikeOf?.rule, "typo");
  assert.equal(editDistance("davidmaragaa", "davidmaraga"), 1);
  assert.equal(editDistance("davidmarga", "davidmaraga"), 1);
});

test("short labels never trigger lookalike — abc.com vs uda.ke", () => {
  const r = checkHost("abc.com", aspirants);
  assert.equal(r.state, "unlisted");
});

test("userinfo trick resolves to the real host", () => {
  const r = checkAddress("https://davidmaraga.com@evil.com", aspirants);
  assert.equal(r.host, "evil.com");
  assert.notEqual(r.state, "confirmed");
});

// ── message extraction ────────────────────────────────────────────────────

test("a pasted message yields hosts, emails skipped, punctuation stripped", () => {
  const msg =
    "Hi! Vote for us at davidmaraga.com and also https://eliudowalo.com/about. Contact me@example.com. Or try unknownsite.co.ke.";
  const hosts = extractHosts(msg);
  assert.deepEqual(hosts, ["davidmaraga.com", "eliudowalo.com", "unknownsite.co.ke"]);
});

test("checkMessage returns one verdict per host, most cautious first", () => {
  const r = checkMessage("see davidmaraga.com and davidmaraga.com.evil.com and nothing.example.com", aspirants);
  assert.equal(r.length, 3);
  assert.deepEqual(r.map((v) => v.state), ["lookalike", "unlisted", "confirmed"]);
});

test("extraction caps at 5 hosts", () => {
  const msg = Array.from({ length: 8 }, (_, i) => `site${i}.co.ke`).join(" ");
  assert.equal(extractHosts(msg).length, 5);
});

test("date-like and version-like tokens are not hosts", () => {
  assert.equal(extractHosts("parl.2024-07-04 happened").length, 0);
});

test('"e.g." and "i.e." in a message are not hosts', () => {
  const msg = "send it via e.g. whatsapp or i.e. the campaign inbox, see davidmaraga.com";
  assert.deepEqual(extractHosts(msg), ["davidmaraga.com"]);
});

test("a one-letter or numeric last label is not a web address", () => {
  assert.equal(extractHosts("version 1.2 and a.b now").length, 0);
  assert.equal(checkAddress("a.b", aspirants).state, "invalid");
  assert.equal(checkAddress("host.123", aspirants).state, "invalid");
});

test("punycode host is flagged", () => {
  const r = checkHost("xn--davidmaraga-u4c.com", aspirants);
  assert.equal(r.punycode, true);
});

// ── invalid / empty ───────────────────────────────────────────────────────

test("non-http schemes, empty and garbage inputs are invalid", () => {
  assert.equal(checkAddress("javascript:alert(1)", aspirants).state, "invalid");
  assert.equal(checkAddress("", aspirants).state, "empty");
  assert.equal(checkAddress("   ", aspirants).state, "empty");
  assert.equal(checkAddress("not a url at all", aspirants).state, "invalid");
  assert.equal(checkAddress("nodot", aspirants).state, "invalid");
});

test("checkMessage with no extractable address returns one invalid verdict", () => {
  const r = checkMessage("call me maybe", aspirants);
  assert.equal(r.length, 1);
  assert.equal(r[0].state, "invalid");
  assert.deepEqual(checkMessage("", aspirants), []);
});

// ── visual diff ─────────────────────────────────────────────────────────

const flat = (runs: { text: string; op: string }[]) =>
  runs.map((r) => `${r.op}:${r.text}`).join("|");

test("alignDiff: inserted character", () => {
  const d = alignDiff("aminna2027", "amina2027");
  assert.deepEqual(
    d.a.filter((r) => r.op === "extra").map((r) => r.text).join(""),
    "n"
  );
  assert.equal(d.b.every((r) => r.op !== "missing"), true);
});

test("alignDiff: deleted character", () => {
  const d = alignDiff("davidmarga", "davidmaraga");
  assert.deepEqual(
    d.b.filter((r) => r.op === "missing").map((r) => r.text).join(""),
    "a"
  );
});

test("alignDiff: substituted character lines up", () => {
  const d = alignDiff("udb", "uda");
  assert.deepEqual(
    d.a.filter((r) => r.op === "extra").map((r) => r.text).join(""),
    "b"
  );
  assert.deepEqual(
    d.b.filter((r) => r.op === "missing").map((r) => r.text).join(""),
    "a"
  );
});

test("alignDiff: different suffix highlights the suffix", () => {
  const d = alignDiff("davidmaraga.org", "davidmaraga.com");
  assert.ok(flat(d.a).includes("extra:o") || flat(d.a).includes("extra:org"));
  assert.ok(flat(d.b).includes("missing:c") || flat(d.b).includes("missing:com"));
});

test("alignDiff: nested host highlights the extra labels", () => {
  const d = alignDiff("davidmaraga.com.evil.com", "davidmaraga.com");
  // Minimal-cost alignment keeps the trailing ".com" equal: "davidmaraga"
  // same, ".com.evil" extra, ".com" same — the inserted middle labels read as
  // the nested part.
  assert.deepEqual(
    d.a.filter((r) => r.op === "extra").map((r) => r.text).join(""),
    ".com.evil"
  );
  assert.equal(d.b.every((r) => r.op !== "missing"), true);
});

// ── payment metadata and revocation state ───────────────────────────────

test("payment metadata is exposed for confirmed donation-capable campaigns", () => {
  const maraga = checkHost("donations.davidmaraga.com", aspirants);
  assert.equal(maraga.state, "confirmed");
  assert.equal(maraga.matches[0].site.payment?.recipientExpectation?.text, "Maraga Campaign");
  const kalonzo = checkHost("stephenkalonzomusyoka.com", aspirants);
  assert.equal(kalonzo.matches[0].site.payment?.directPayment?.businessNumber, "400200");
});

test("an exactly matching revoked address never confirms as current", () => {
  const fixture: Aspirant[] = [{
    name: "Example Candidate",
    sites: [{
      url: "https://old-example.com/",
      kind: "campaign",
      basis: "named",
      registryState: "revoked",
      revocation: { date: "2026-12-31", reason: "Campaign withdrew recognition" },
    }],
  }];
  const result = checkHost("donate.old-example.com", fixture);
  assert.equal(result.state, "revoked");
  assert.equal(result.matches[0].site.registryState, "revoked");
});

test("a revoked address is not a current lookalike reference", () => {
  const fixture: Aspirant[] = [{
    name: "Example Candidate",
    sites: [{
      url: "https://old-example.com/",
      kind: "campaign",
      basis: "named",
      registryState: "revoked",
      revocation: { date: "2026-12-31", reason: "Campaign withdrew recognition" },
    }],
  }];
  assert.equal(checkHost("old-example.net", fixture).state, "unlisted");
});
