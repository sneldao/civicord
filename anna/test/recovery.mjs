// recovery.js — question checkpoint + saved answers.

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  ACTIVE_TASK_KEY,
  validateCheckpoint,
  readActiveTask,
  writeCheckpoint,
  clearCheckpoint,
  saveAnswer,
  readLastAnswer,
} from "../bundle/recovery.js";
import { fakeAnna } from "./fake-anna.js";

const cp = { v: 1, id: "q-1", question: "are any sites in Gravesham gone?" };
const record = {
  question: cp.question,
  slug: "gravesham",
  candidates: [0],
  focus: "status",
  auditDate: "2026-09-07",
  at: 1700000000000,
};

test("checkpoint validates; bad envelopes are corrupt", () => {
  assert.ok(validateCheckpoint(cp).checkpoint);
  assert.ok(validateCheckpoint({}).corrupt);
  assert.ok(validateCheckpoint({ ...cp, v: 2 }).corrupt);
  assert.ok(validateCheckpoint({ ...cp, question: 3 }).corrupt);
});

test("read → restore the question; corrupt is reported and kept", async () => {
  const anna = fakeAnna();
  await writeCheckpoint(anna, cp);
  const res = await readActiveTask(anna);
  assert.equal(res.status, "valid");
  assert.equal(res.checkpoint.question, cp.question);

  anna.store.set(ACTIVE_TASK_KEY, { junk: true });
  const res2 = await readActiveTask(anna);
  assert.equal(res2.status, "corrupt");
  assert.deepEqual(anna.store.get(ACTIVE_TASK_KEY), { junk: true });
});

test("saved answer round-trips via answers/<ts> + answers/last", async () => {
  const anna = fakeAnna();
  await saveAnswer(anna, record);
  const back = await readLastAnswer(anna);
  assert.deepEqual(back, record);
  await clearCheckpoint(anna);
  assert.equal((await readActiveTask(anna)).status, "none");
});
