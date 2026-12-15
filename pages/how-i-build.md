# How I build my addons

Most of the code in these addons is written by an AI, Claude Code. I come up with the idea, say
how it should work and look in game, and keep at it until I'm happy with it. Yes, that is vibe
coding. I still want the addons to be solid, so I stick to a few habits. The first part of this
page is for players, the second part for addon developers who want the details.

## For players

### Made for your version of the game

Most addons run on WoW: Forever and Classic Era, and some on other clients too. The game works a
bit differently on each, so an addon is checked on every client it says it supports, using that
client's own spells, items and numbers. Which clients an addon runs on is shown on its page.

### Checked by the computer, then by me

Before a change goes out, a set of automatic checks runs that plays through the addon's features
and fails loudly when something broke. Then I log in and try the change myself on each client:
does it look right, does it do what it should, and no error pop-ups. A change isn't done until
I've seen it working in game.

### Settings where you expect them

An addon with settings has them under Esc > Options > AddOns, and usually also in their own
window that opens with a slash command (the addon's page tells you which).

### Found a bug, or have an idea?

Open an issue on GitHub; there's an **Issues** button on every addon's page. Tell me which
version of the game you play, what you did, and paste the error text if you got one (the addon
[BugSack](https://www.curseforge.com/wow/addons/bugsack) makes that easy).

## For developers

### Looking things up

The WoW API differs per client and changes with patches. An AI will happily use a function that
doesn't exist on Classic Era, so it doesn't get to guess. It checks
[warcraft.wiki.gg](https://warcraft.wiki.gg/) first, and Blizzard's own UI code to see how the
game uses something. For WoW: Forever there is [thott.bot](https://thott.bot/), which reads the
game's own data files. Spells, items and the like come from the client's data tables, exported
per client and version from [wago.tools](https://wago.tools/db2). If only the game can answer a
question (does WoW: Forever have this?), I try it in game.

### Tests

New behaviour gets a test first, in [busted](https://lunarmodules.github.io/busted/), against a
stubbed game client. The test has to fail before the code is written, and pass after. Lint, all
tests and a coverage check run as one command, and nothing is committed while it is red.

The stubs are only a guess at how the real client behaves. Where that matters, such as
Blizzard's own frames and mixins or how an EditBox handles what you type, there are also
[WoWUnit](https://github.com/Jaliborc/WoWUnit) tests that run inside the game at login. Each time
the game turned out to behave differently than the stubs, that difference got a test.

### In-game checks

Every change also gets a short checklist per client: what to look at, what should happen, and no
Lua errors in BugSack. Debug builds take a screenshot the first time each check comes up, so I
can see afterwards what the client actually did.

### Issues and commits

Everything I work on is a GitHub issue, on one board for all addons. Besides Todo, In Progress
and Done it has a column "Check in game": built, but not yet seen in game. Every commit mentions
its issue, and commit messages follow
[Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:` and so on), so the
history doubles as a changelog.

### Code rules

- Code that runs a lot (events, tooltips, OnUpdate) doesn't create new tables each time.
- Names the game or other addons see, such as saved variables, frames and slash commands, come
  from the addon's folder name, so renaming an addon is a small change.
- Classes and API stubs are annotated for the Lua language server.
- Options use plain AceConfig/AceGUI: their own window, and the same pages under
  Esc > Options > AddOns.
- Comments explain the code. What changed, and why, goes in the commit message.

### Clients and git

Each client's AddOns folder holds a git worktree of the addon on its own local branch, so every
client runs exactly the version that was tested for it.

### Libraries

When two addons need the same thing, it moves into a library (LibDataGrid-1.0, LibGoThere-1.0,
LibCheers-1.0 and others) with its own tests. Every addon pins the same tagged version. They are
under Libraries on this site.

## This site

This site is built the same way, and its code is on GitHub:
[Langmans/Langmans.github.io](https://github.com/Langmans/Langmans.github.io).

I don't write anything twice for it. Every addon page is that addon's own README, which GitHub
renders. The rest comes from files the addon already has: the icon, the game versions and the
ElvUI label from its `.toc`, the libraries from its `.pkgmeta`, and the CurseForge button from
its CurseForge project id. A small Node script with no dependencies puts it all together, and a
GitHub Actions workflow rebuilds the site every night, so a README change shows up the next day.

The spellbook look came from a design skill for Claude
([Impeccable](https://github.com/pbakaus/impeccable)): it asked who visits the site, offered a
few directions, and I picked the spellbook.
