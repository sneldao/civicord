// civicord/active-task — keeps the in-flight question so a closed window
// reopens with it still in the box. Same envelope discipline as
// doorknock/anna/bundle/recovery.js: versioned, strictly validated,
// corrupt-is-never-auto-erased.

import { storageGet, storageSet } from "./session.js";

export const ACTIVE_TASK_KEY = "civicord/active-task";
export const LAST_ANSWER_KEY = "answers/last";
export const ANSWER_PREFIX = "answers/";

const CHECKPOINT_VERSION = 1;

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const str = (v, max) => typeof v === "string" && v.length > 0 && v.length <= max;

export function validateCheckpoint(raw) {
  if (!isObj(raw)) return { corrupt: "not an object" };
  if (raw.v !== CHECKPOINT_VERSION) return { corrupt: `version ${raw.v}` };
  if (!str(raw.id, 80) || !str(raw.question, 500)) return { corrupt: "missing fields" };
  return { checkpoint: raw };
}

export async function readActiveTask(anna) {
  const res = await storageGet(anna, ACTIVE_TASK_KEY);
  if (res == null) return { status: "none" };
  const v = validateCheckpoint(res);
  return v.corrupt ? { status: "corrupt", reason: v.corrupt } : { status: "valid", checkpoint: v.checkpoint };
}

export const writeCheckpoint = (anna, cp) => storageSet(anna, ACTIVE_TASK_KEY, cp);
export const clearCheckpoint = (anna) => storageSet(anna, ACTIVE_TASK_KEY, null);

/** answer record: {question, slug, candidates, focus, auditDate, at} */
export function validateAnswer(raw) {
  if (!isObj(raw)) return null;
  if (!str(raw.question, 500) || !str(raw.slug, 120) || !str(raw.focus, 20)) return null;
  if (!str(raw.auditDate, 40) || typeof raw.at !== "number") return null;
  if (!Array.isArray(raw.candidates) || !raw.candidates.every((i) => Number.isInteger(i))) return null;
  return raw;
}

export async function saveAnswer(anna, record) {
  const key = `${ANSWER_PREFIX}${new Date(record.at).toISOString()}`;
  await storageSet(anna, key, record);
  await storageSet(anna, LAST_ANSWER_KEY, record);
}

export async function readLastAnswer(anna) {
  return validateAnswer(await storageGet(anna, LAST_ANSWER_KEY));
}
