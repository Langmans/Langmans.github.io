# How I build my addons

Most of the code in these addons is written by an AI, Claude Code. I come up with the idea, say
how it should work and look in game, and keep at it until I'm happy with it. Yes, that is vibe
coding. I still want the addons to be solid, so I stick to a few habits. This page is about
those.

## Looking things up

The WoW API is different on every client and changes with patches. An AI will happily use a
function that doesn't exist on Classic Era, so I don't let it guess. It checks
[warcraft.wiki.gg](https://warcraft.wiki.gg/) first, and Blizzard's own UI code to see how the
game uses something. If only the game can answer a question (does WoW: Forever have this?), I
try it in game.

## Tests

New behaviour gets a test first, in [busted](https://lunarmodules.github.io/busted/), against a
fake version of the game. The test has to fail before the code is written, and pass after.
Linting, all tests and a coverage check run together, and I don't commit while any of them is
red.

That fake game is only a guess at how the real one behaves. Where it matters, such as Blizzard's
own frames or how a text box handles what you type, there are also
[WoWUnit](https://github.com/Jaliborc/WoWUnit) tests that run inside the real game when you log
in. Each time the game turned out to work differently than the fake one, I added a test for it.

## Playing it

Tests don't tell you whether something feels right, so every change also gets a short checklist
per client: what to look at, what should happen, and no Lua errors in BugSack. A change isn't
done until I've seen it in game. Test builds take a screenshot the first time each check comes
up, which helps when something looked off and I want to know what the game actually did.

## Issues and commits

Everything I work on is a GitHub issue, on one board for all addons. Besides Todo, In Progress
and Done it has a column "Check in game": built, but I haven't seen it in game yet. Every commit
mentions its issue, and the commit messages follow
[Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:` and so on), so the
history doubles as a changelog.

## A few code rules

- Code that runs a lot (events, tooltips, every frame) doesn't create new tables each time.
- Names the game or other addons see, such as saved variables, frames and slash commands, come
  from the addon's folder name. Renaming an addon is then a small change.
- Types are annotated for the Lua language server, so the editor catches mistakes early.
- Options use the standard Ace3 panels: in their own window, and under Esc > Options > AddOns.
- Comments explain the code. What changed, and why, goes in the commit message.

## Classic Era and Forever

Most addons run on WoW: Forever and Classic Era. Each client's AddOns folder has its own git
checkout of the addon, so I always know which version I'm testing where.

## Libraries

When two addons need the same thing, I move it into a library (LibDataGrid-1.0,
LibGoThere-1.0, LibCheers-1.0 and others), with its own tests. All my addons use the same tagged
version of a library. You'll find them under Libraries.

## Found a bug?

Open an issue on GitHub; there's an Issues button on every addon's page. Mention the client,
what you did, and the Lua error if you got one.
