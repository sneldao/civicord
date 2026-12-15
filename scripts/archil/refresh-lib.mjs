import { createHash } from "node:crypto";

export function sha256Text(text) {
  return createHash("sha256").update(text).digest("hex");
}

export function hostForUrl(url) {
  try {
    return new URL(url).hostname.toLowerCase() || "invalid";
  } catch {
    return "invalid";
  }
}

/** Flatten frontend candidates.json into unique crawl targets keyed by URL.
 * Several candidates can share a party or campaign-domain URL; fetching it once
 * and carrying every subject forward is both cheaper and more polite.
 */
export function flattenCandidates(candidates) {
  const byUrl = new Map();
  for (const candidate of candidates) {
    for (const website of candidate.websites ?? []) {
      if (!website?.url) continue;
      const url = website.url;
      if (!byUrl.has(url)) {
        byUrl.set(url, {
          url,
          url_sha256: sha256Text(url),
          host: hostForUrl(url),
          subjects: [],
        });
      }
      byUrl.get(url).subjects.push({
        person_id: String(candidate.id ?? ""),
        person_name: candidate.name ?? "",
        prior: {
          status_class: website.audit?.statusClass ?? "",
          status_code: website.audit?.statusCode ?? "",
          final_url: website.audit?.finalUrl ?? "",
          redirected: Boolean(website.audit?.redirected),
          name_found: website.audit?.nameFound ?? null,
          change_signal: website.changeSignal ?? "",
        },
      });
    }
  }
  return [...byUrl.values()].sort((a, b) => a.url.localeCompare(b.url));
}

/** Assign targets to shards without splitting a host across shards.
 * This keeps repeated party-domain URLs serial inside one worker and prevents
 * two microVMs from touching the same host at the same time.
 */
export function shardTargets(targets, shardCount) {
  const count = Math.max(1, Number(shardCount) || 1);
  const groups = new Map();
  for (const target of targets) {
    if (!groups.has(target.host)) groups.set(target.host, []);
    groups.get(target.host).push(target);
  }
  const hostGroups = [...groups.entries()].sort((a, b) => {
    const bySize = b[1].length - a[1].length;
    return bySize || a[0].localeCompare(b[0]);
  });
  const shards = Array.from({ length: count }, (_, index) => ({
    name: `shard-${String(index).padStart(3, "0")}`,
    targets: [],
    hosts: [],
    size: 0,
  }));
  for (const [host, members] of hostGroups) {
    shards.sort((a, b) => a.size - b.size || a.name.localeCompare(b.name));
    const shard = shards[0];
    shard.targets.push(...members);
    shard.hosts.push(host);
    shard.size += members.length;
  }
  return shards
    .filter((shard) => shard.targets.length)
    .map((shard) => ({
      name: shard.name,
      hosts: shard.hosts.sort(),
      targets: shard.targets.sort((a, b) => a.host.localeCompare(b.host) || a.url.localeCompare(b.url)),
    }));
}

export function shardToJsonl(shard) {
  return shard.targets.map((target) => JSON.stringify(target)).join("\n") + "\n";
}

export function shardStats(shards) {
  const sizes = shards.map((shard) => shard.targets.length);
  return {
    shards: shards.length,
    targets: sizes.reduce((sum, n) => sum + n, 0),
    minTargets: sizes.length ? Math.min(...sizes) : 0,
    maxTargets: sizes.length ? Math.max(...sizes) : 0,
  };
}
