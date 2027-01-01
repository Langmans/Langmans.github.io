# Langmans.github.io

The site for Langmans' World of Warcraft addons and libraries, built from the projects' own
READMEs and published with GitHub Pages.

## How it works

`scripts/build.mjs` (Node 22, no dependencies) reads `sites.json` and, for every repo listed
there, fetches from GitHub:

| What | From |
|---|---|
| The page body | `README.md`, already rendered to HTML by the GitHub API |
| Images | relative images in the README, copied next to the page |
| Moving pictures | an SVG with `<animate>` in it, or an animated WebP, moves only for who has not asked for less motion (`prefers-reduced-motion: no-preference`). Anybody else gets a still, `<name>.still.svg`, that `scripts/still.mjs` makes: an SVG at a moment at which much is to be seen, a WebP its first picture |
| Sounds | a relative link to an `.ogg` becomes a play button; in a table row with a picture it shows its own wave, cut out of that picture |
| Films | a picture that links to an `.mp4` in one of our releases plays on the page, in [Video.js 10](https://videojs.org) from jsDelivr. `assets/films.css` has a skin per film, by the name of its file: the colours and the font of the player, and the frame around it |
| Choices under a picture | lines of links right under it, `Look: [Calm](calm.svg) · [Bands](bands.svg)`, become dropdowns that change it; links that differ by what follows the `#` choose a part of one file |
| Look | `assets/skins.css`: the site as ElvUI or EllesmereUI, chosen in the top bar and kept in the browser; parchment is the site's own |
| Logo per client | `assets/clients/<client>.webp`, 72 pixels high, from the game's own art |
| Icon | `## IconTexture: Interface\Icons\<Name>` in the .toc, fetched from Blizzard's icon renderer; `sites.json` → `icons` for a repo whose toc names none the site can show: a game icon, or a picture in that repo such as `painted/icon.png`. It is also the page's favicon; the index pages use `sites.json` → `icon` |
| Clients | the `## Interface:` numbers of every .toc in the repo root |
| ElvUI / EllesmereUI label | `ElvUI` or `EllesmereUI*` in the .toc's `Dependencies` / `OptionalDeps` |
| Badges | the README's opening paragraph of badges, moved into the details frame after the intro |
| Link buttons | GitHub always; Issues when the repo has them on; CurseForge, Wago, WoWInterface from `X-Curse-Project-ID`, `X-Wago-ID`, `X-WoWI-ID` |
| Requires / Optional | the toc's `Dependencies`/`RequiredDeps` and `OptionalDeps`; Optional leaves out debug and test hooks (_DebugLog, OAPDebug, WoWUnit) and libraries |
| Libraries line | the `externals` of `.pkgmeta`; our own libraries link to their page here |
| Used by | that Libraries line turned around: on a library's page, every project of `sites.json` whose `.pkgmeta` embeds it, libraries among them |
| Changes page | `CHANGELOG.md`, rendered by the GitHub API, at `<name>/changes/`; a Changes button on the project page when the file exists |
| Pages | every markdown file under `docs/`, at `<name>/docs/<file>/`, titled by its h1. Those in `docs/modules/` are listed as Modules, those right under `docs/` as Pages; deeper ones are reached through links |
| Goes well with | `## X-Recommended-Addons:` in the .toc, comma separated; a field of our own, the game and CurseForge ignore it |
| Links to another project | a link to another repo of `sites.json`, or to its changelog or a page under its `docs/`, goes to its page here; Alt+click opens it on GitHub |
| Contents list | the README's `h2` and `h3` headings |
| Version | the newest GitHub release, if any; a pre-release only when there is no other |
| Versions of the pages | the normal pages are those of the newest release. `<name>/next/` has those of the default branch when they differ, and `<name>/<tag>/` those of the five releases before it (a beta only while nothing stable came after it). A release that only holds files, such as films, has a tag that is no number and does not count |
| What changed | on the pages of the next version `scripts/diff.mjs` marks words with `<ins>` and `<del>`, a picture that changed shows both with a slider, and the menu says which pages are new or changed |
| A test version | a pre-release `dev` with a zip, as Lightwork's `dev.yml` makes one after each push: the pages of the next version link to it, and those of a project without a release |
| Not released yet | a repo without a release shows its default branch and says so, without marks: there is nothing to compare with. On the changes page *Unreleased* of a released project reads *In the next version* |
| Download button | that release, for who has no `X-Curse-Project-ID` |

`scripts/templates.mjs` holds the HTML, `assets/site.css` the look (a spellbook: leather,
parchment, gold-rimmed game icons). The design decisions are in [DESIGN.md](DESIGN.md), the
product facts in [PRODUCT.md](PRODUCT.md).

## sites.json

`url` is where the site stands. Every project page names the address search engines should show (`rel="canonical"`):
that of the newest release, or its own when only that version has the page.

`sections` are the books in the top bar (Addons, ElvUI, Libraries, Other); each has `groups`, the
chapters with their tab on the book's edge. A book with one group shows no tabs. A repo appears
only when it is listed here.

`renamed` names projects by what they were called before. GitHub Pages has no redirects of its own, so the page for an
address that is not there, `404.html`, sends those on, and a name in other letters (`/lightwork/`) too. A page that only the next version has is
found under `next/`, and the other way round once it is released.

`pages` are the site's own pages (such as "How I build"): markdown in `pages/`, rendered by
GitHub's markdown endpoint, linked in the top bar after the books.

## Build and look locally

```sh
GITHUB_TOKEN=$(gh auth token) node scripts/build.mjs
node scripts/serve.mjs   # http://127.0.0.1:4173/
node --test scripts/diff.test.mjs scripts/still.test.mjs
```

Without a token GitHub allows 60 requests an hour, too few for a full build.

## Publishing

`.github/workflows/pages.yml` builds and deploys on a push to `main`, daily at 04:17 UTC, and on
demand. Every half hour `scripts/releases.mjs` asks which release each repo has now, and compares that with
the site's own `releases.json`: a new one builds the site as well. GitHub Pages takes the whole site at once, so
that is all of it, in about half a minute. Pages must use **GitHub Actions** as its source (Settings → Pages).
