// Positional serialization for /steward.json — the compact per-group row
// tuples the steward page hydrates from, instead of ~3MB of SSR table HTML.
// Field order is the wire contract with steward.astro's client row template
// and its export-from-JSON reader; keep them in lockstep.
//
// [candidateId, candidateName, party, seat, url, statusClass, finalUrl,
//  changeSignal, significance, note, followFingerprint, followSummary]
//
// Pure module (no astro:content) so node tests can pin the contract.

export interface StewardRowLike {
  candidateId: string;
  candidateName: string;
  party: string;
  seat: string;
  url: string;
  statusClass: string;
  finalUrl: string;
  changeSignal: string;
  significance?: string;
  note?: string;
  followFingerprint: string;
  followSummary: string;
}

export type StewardRowTuple = [
  string, string, string, string, string, string,
  string, string, string, string, string, string,
];

export function stewardRowTuple(r: StewardRowLike): StewardRowTuple {
  return [
    r.candidateId,
    r.candidateName,
    r.party,
    r.seat,
    r.url,
    r.statusClass,
    r.finalUrl,
    r.changeSignal,
    r.significance ?? "",
    r.note ?? "",
    r.followFingerprint,
    r.followSummary,
  ];
}

export function serializeStewardGroups(
  groups: Array<{ key: string; rows: StewardRowLike[] }>,
): { groups: Array<{ key: string; rows: StewardRowTuple[] }> } {
  return {
    groups: groups.map((g) => ({
      key: g.key,
      rows: g.rows.map(stewardRowTuple),
    })),
  };
}
