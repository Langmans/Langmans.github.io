// The newest release of every repo on the site.
//
// Run: GITHUB_TOKEN=... node scripts/releases.mjs <address of the site>
// Says whether one differs from what the site was built with (its releases.json), for the workflow.

import { appendFile, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

/** A release of the project itself; one that only holds files, such as films, has another kind of tag. */
export const isVersion = (tag) => /^v?\d/.test(tag);

/** The newest one, a pre-release only when there is nothing else. */
export const newest = (releases) => releases?.find((r) => !r.prerelease && !r.draft) ?? releases?.find((r) => !r.draft) ?? null;

/** Per repo the tag of its newest release, all in one question to GitHub. */
export async function tags(site, token) {
  const repos = site.sections.flatMap((s) => s.groups.flatMap((g) => g.repos));
  const fields = 'releases(first: 10, orderBy: {field: CREATED_AT, direction: DESC}) { nodes { tagName isPrerelease isDraft } }';
  const query = `query($owner: String!) { ${repos.map((name, i) => `r${i}: repository(owner: $owner, name: ${JSON.stringify(name)}) { ${fields} }`).join(' ')} }`;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'addon-site-build' },
    body: JSON.stringify({ query, variables: { owner: site.owner } }),
  });
  const { data } = await res.json();
  if (!res.ok || !data) throw new Error(`releases: ${res.status}`);
  return Object.fromEntries(repos.map((name, i) => {
    const nodes = data[`r${i}`]?.releases.nodes.map((r) => ({ tag: r.tagName, prerelease: r.isPrerelease, draft: r.isDraft }));
    return [name, newest(nodes?.filter((r) => isVersion(r.tag)))?.tag ?? null];
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const site = JSON.parse(await readFile(new URL('../sites.json', import.meta.url), 'utf8'));
  const res = await fetch(`${process.argv[2]}/releases.json`, { cache: 'no-store' });
  const built = res.ok ? await res.json() : {};
  const now = await tags(site, process.env.GITHUB_TOKEN);
  const changed = Object.keys(now).filter((name) => now[name] !== (built[name] ?? null));
  console.log(changed.length ? `New: ${changed.map((name) => `${name} ${now[name]}`).join(', ')}` : 'Nothing new');
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `changed=${changed.length > 0}\n`);
}
