---
name: Spellbook
mode: read
---

# Design

The site is the game's spellbook. The frame (ground, top bar, tabs, entry heads, buttons)
belongs to the game's world; the README column inside a leaf stays a calm reading column.

## Tokens

| Token | Value | Use |
|---|---|---|
| `--leather` | `#2a1a10` | page ground |
| `--leather-hi` | `#3d2615` | label background |
| `--tab` | `#4a2e18` | chapter tabs |
| `--parchment` | `#efe3c4` | leaves |
| `--parchment-edge` | `#dcc79a` | leaf edge, top-bar links |
| `--ink` | `#2f2113` | body text |
| `--ink-soft` | `#5b4630` | descriptions, secondary text |
| `--ink-faint` | `#5d482e` | clients line, meta (4.5:1, also at the darker edge of the parchment) |
| `--rule` | `#c9b083` | rules, borders on parchment |
| `--gold`, `--gold-hi`, `--gold-lo` | `#b8892f`, `#e8c66e`, `#6b4a14` | icon rims (bevel: hi top-left, lo bottom-right), current tab, current book |
| `--title` | `#7a2a1a` | titles in Marcellus SC |
| `--link` | `#78250e` | links in the README |
| `--yellow` | `#ffd100` | button text, focus ring |

## Type

- **Marcellus SC** (Google Fonts): site name, book and chapter titles, entry names, buttons,
  README `h2`/`h3`. Never running text.
- **Reading face**: Iowan Old Style / Palatino / Georgia, 17px in READMEs, measure 72ch.
- **UI face**: system-ui for small functional text (clients line, labels, contents list, tables).
- **Monospace** only for code.

## Components

- **Icon**: the game icon at 56px (76px on a project page) inside a 3px gold bevel. Hovering an
  entry lights it like a spell button under the mouse (a gold glow, the one authored motion).
- **Entry**: icon, name, ElvUI/EllesmereUI labels, description, clients line. The whole entry is
  the link (the name's `::after` covers it).
- **Tabs**: one per chapter on the book's right edge, the first entry's icon on each; the chapter
  being read stands out further.
- **Menu**: on narrow screens one closed `<details>` bar, stuck to the top of the screen, holds the
  books, the look and the page's own list (the tabs, or the contents). It names the part being read
  after "Menu", and closes after a jump, a tap beside it, or Esc. A script moves the three in and
  out; without scripts they stay in the page.
- **Button**: the game's red panel button with a gold bevel and yellow text, for every link out
  (GitHub, CurseForge, ...).
- **Requires / Optional / Libraries / Used by**: rows of small chips, labels in one column; our own
  projects gold-rimmed and linked. Used by, on a library's page, shows its users as addon plates
  with their icons.
- **Contents**: sticky beside the README on wide screens; first an entry back to the page head,
  "Introduction" on a README or a page of the site's own, "Top" on a changelog.
  On narrow screens it is in the menu. The heading being read gets a gold diamond.

- **Badges**: a README's opening paragraph of badges moves into the project details frame.
- **Project details**: badges and the chip rows share a ruled frame on faintly lighter
  parchment. It follows the README's intro and first picture, at the README text's measure
  (72ch), so frame, text and pictures share one left and right edge; a gold rule with a
  diamond in the middle closes it off from the rest of the README.
- **Tables** (in READMEs and the index's table view): no white cells; a gold rule above and
  below, a header row in Marcellus SC on a faint gold tint, thin ink rules between rows, every
  other row lightly tinted.
- **View switch**: Spellbook / Table on an index page, a two-part gold control; the choice is
  remembered. The table sorts by its column buttons; a gold triangle marks the sort.

- **Table filters**: a search field and a choice per Category (the toc's `## Category`), Client
  and UI (the ElvUI/EllesmereUI integrations; their tooltip still says "Works with"), as labelled fields on the parchment above the table; a count shows when rows
  are hidden.
- **Inspiration**: a README's `> [!NOTE]` that starts with **Inspiration:** moves into the
  project head, in the free space right of the title, as a margin note: between two gold
  rules, a gold diamond and "Inspiration" in Marcellus SC, the text in italics. When the head
  is too narrow for both it wraps under the buttons, lined up with the title. Other GitHub
  alerts in a README get the same look.
- **Code**: blocks are the game's macro window, dark leather with light text; highlighting in
  the game's text colours (gold keywords, quest-green strings, blue numbers, orange functions).
- **Sounds**: a link to an `.ogg` is a small key with a gold line and a play mark, filled gold while it plays.
  In a table row with a picture it is the sound's own wave, cut out of that picture: it lights up from left to right as
  it plays, and the picture with it.
- **Films**: Video.js in a skin of the film's own world (`assets/films.css`): a bevelled frame, the accent colour and the
  font of that theme, and under it a button to play with sound. In a table the control bar waits until it plays.
- **Lightbox**: a README image opens on a parchment sheet with a gold rim over darkened
  leather, its alt text as an italic caption. Esc or any click closes it; ctrl/middle click
  still opens the file.
- **Changes page**: the project's CHANGELOG.md as a leaf of its own under the project page,
  same head (icon and name keep their view-transition names), versions as the contents.
- **Version bar**: under the project's head, a thin frame per version, the open one with a gold edge, and one line on
  what the open one is: not released yet, or older. Honest before handsome: nothing released says so.
- **Marks of the next version**: what came has a green line under it and a green ground, what went is struck through in
  red; line and colour both tell. In the menu a small *New* (green) or *Changed* after the page's name.
- **Switch** for the marks: a leather groove with a gold stud, red as the buttons when on; flat and square in ElvUI, a
  pill in EllesmereUI. It stands above the contents, which scroll below it.
- **Picture slider**: before and after on top of each other, a gold line with a round grip (a native range
  input). It follows the mouse; a finger drags or taps it, and the arrow keys move it. Pictures of different sizes stand next to each other instead.
- **Button icons**: Octicons (GitHub mark, issue, history) and the CurseForge anvil before the label, in the button's
  yellow with its text shadow; buttons without an icon stay text only.
- **External links**: a text link that leaves the site ends in a small drawn arrow up and out
  (an SVG mask in the link colour). Buttons, chips and image links go without.

## Motion

- **Entry to page**: a cross-document view transition; the entry's icon and name move into the
  project page's head (0.38s, ease-out), the rest cross-fades. Off under reduced motion.
- **Spell highlight**: the icon glow on hover and focus (0.2s).
- Nothing else moves.

## Layout

- Index: one leaf as an open spread, a spine shadow down the middle, entries in two columns
  either side of it. One column under 60rem.
- Project page: entry head across the leaf (name, description, clients, buttons; the
  Inspiration note to the right), then contents (13.5rem) and README side by side; the details
  frame sits inside the README after its intro and first picture, or before its first h2 when
  the picture comes later.
