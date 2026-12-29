// Address check for the Kenya 2027 register: is this link the confirmed
// campaign address? Compares hostnames only — never fetches, never renders the
// input back as a link. See methodology §9.

export type CheckState = "empty" | "invalid" | "confirmed" | "unlisted";

export interface AspirantSite {
  url: string;
  kind: string;
  basis: string;
  evidence?: { label: string; url: string };
}

export interface Aspirant {
  name: string;
  party?: string;
  sites: AspirantSite[];
}

export interface CheckResult {
  state: CheckState;
  host: string;
  matches: { aspirant: Aspirant; site: AspirantSite }[];
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

export function checkAddress(input: string, aspirants: Aspirant[]): CheckResult {
  const trimmed = input.trim();
  if (!trimmed) return { state: "empty", host: "", matches: [] };

  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return { state: "invalid", host: "", matches: [] };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { state: "invalid", host: "", matches: [] };
  }
  let host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (host.startsWith("www.")) host = host.slice(4);
  if (!host.includes(".")) return { state: "invalid", host, matches: [] };

  const matches: CheckResult["matches"] = [];
  for (const aspirant of aspirants) {
    for (const site of aspirant.sites ?? []) {
      const domain = hostOf(site.url);
      if (!domain) continue;
      if (host === domain || host.endsWith(`.${domain}`)) {
        matches.push({ aspirant, site });
      }
    }
  }
  return { state: matches.length ? "confirmed" : "unlisted", host, matches };
}
