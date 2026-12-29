import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkAddress, type Aspirant } from "./kenya.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const seed = JSON.parse(readFileSync(path.join(here, "../data/kenya-seed.json"), "utf8"));
const aspirants = seed.aspirants as Aspirant[];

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

test("lookalike hosts are unlisted", () => {
  assert.equal(checkAddress("davidmaragaa.com", aspirants).state, "unlisted");
  assert.equal(checkAddress("notdavidmaraga.com", aspirants).state, "unlisted");
  assert.equal(checkAddress("davidmaraga.com.evil.com", aspirants).state, "unlisted");
});

test("userinfo trick resolves to the real host, which is unlisted", () => {
  const r = checkAddress("https://davidmaraga.com@evil.com", aspirants);
  assert.equal(r.state, "unlisted");
  assert.equal(r.host, "evil.com");
});

test("non-http schemes, empty and garbage inputs are invalid", () => {
  assert.equal(checkAddress("javascript:alert(1)", aspirants).state, "invalid");
  assert.equal(checkAddress("", aspirants).state, "empty");
  assert.equal(checkAddress("   ", aspirants).state, "empty");
  assert.equal(checkAddress("not a url at all", aspirants).state, "invalid");
  assert.equal(checkAddress("nodot", aspirants).state, "invalid");
});
