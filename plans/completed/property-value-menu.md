# Plan: an action menu on a front matter value in the note's HTML view

Status: **done**

---

## 1. What this delivers

In the open note's HTML view, the properties panel draws each front matter value as a pill
(`renderFrontmatterProperties()` in `ui-functions-render/render-frontmatter-properties.js`). Today a
press on a pill adds a `property:value` filter, every time, with nothing asked.

After this change the pill is a `<button>`, and a press opens a small menu under it with two items:

- **filter `property`** — the label names the property it will filter by (`filter people`), and
  not the value: a value can be long, and it is already on the pill the menu hangs from (§7.1). What it does is the press's job today, unchanged:
  `parseSearchString(value, property)` then `addFilterThenFindMatches()`. The file list re-renders
  under the open modal.
- **copy** — puts the pill's value on the clipboard, as plain text, and the pill wears a tick for a
  moment to say so.

- **Left click only.** It is the pill's ordinary press, through the ordinary `click` delegate. No
  `contextmenu` listener, and right click keeps the browser's own menu.
- **Labels are lower case** — `filter people` and `copy` — as every other menu in the app is
  (`copy with headers`, `delete column`, `remove from layout`). The filter item's label is written
  each time the menu opens, from the pill's `data-property` and `data-value`, as `textContent` — so
  nothing needs escaping.
- **One pill, one value.** A list is already drawn as one pill per item, so copy copies that item
  and the filter item filters by that item, as the press does today. An object value is already
  drawn as its JSON text and is copied as that text.
- **Copy copies the value only**, not `people: ann`. The value is what a person pastes somewhere
  else; the `property:value` form is the search box's syntax and the filter item is the way to that.
- **An empty string draws no pill**, as `null` and `[]` already draw none. `key: ""` used to draw a
  pill with no text — a few pixels of padding, hard to press, with nothing to filter by and nothing
  worth copying. So every pill has a value, and both items always apply.
- **A second press on the same pill reopens the menu**, rather than toggling it shut. The browser's
  light dismiss closes the popover on the press, and the pill's handler then opens it again in the
  same place — the column menu has exactly this, and says so in `handleColumnMenuOpen`.
- **The history view gets it too.** A past version is drawn into the same modal through the same
  `parseContent()`, so its pills open the same menu. Filtering by a past version's value may match
  no note today; that is expected, not a bug.
- **It works from the keyboard.** The pill is a button, so Tab reaches it and Enter or Space opens
  the menu; Tab moves through the items, and closing the menu — Escape, or choosing an item — puts
  focus back on the pill (§2.3). A second Escape then closes the note, as it does today.
- **The pill keeps a tooltip**, now `property actions` — generic, so it stays true whichever items
  the menu shows for a value.

**Out of scope:** a third item; the same menu on the tag pills in the note's body; a menu anywhere
outside the properties panel.

### 1.0 Why a button

A pill was a `<span>` with a `data-action`. A button is what it is — something pressed that opens a
menu — and making it one is what gives the rest of this plan for free:

- **Focus.** A span takes none, so after the menu closed focus fell to the dialog or the body. A
  button opened as the popover's `source` gets focus back when the popover closes (§2.3).
- **The keyboard.** Tab and Enter/Space need no code — a button's keyboard press is a `click` with
  `detail === 0`, through the ordinary delegate.
- **The anchor.** `showPopover({ source: pill })` makes the pill the menu's anchor, so no
  `anchor-name` is written on anything and the tooltip, which writes one inline, cannot clash with it
  (§2.3).
- **`aria-haspopup="menu"`** means something on a button; on a span with no role it did not.

**Accepted costs.** Every pill in the panel is a tab stop, so a long list puts many between the
note's header and its text. A button's text cannot be drag-selected, so a value can no longer be
selected by hand from the panel — the copy item is the answer to that. And a front matter pill and a
`#tag` pill now differ in kind, not only in behaviour (§1.1).

### 1.1 To consider: a different look for front matter pills

After this change two pills that look alike do different things. A `#tag` pill in the note's body
is still a span that filters on one press; a front matter pill is a button that opens a menu. That
is accepted for now. The obvious way to deal with it, if it proves confusing, is to **give the front
matter pills a visibly different look** from tag pills, so the different behaviour is signalled
before the press. Not decided whether separating them visually is wanted — note it, try the feature, and come back to it.

---

## 2. The menu: the app's own popover menu

**Decided: the menu is an `.app-menu` popover, built the way the table's copy button menu is** —
`#range-copy-menu` in `index.html`, `ui-functions-click/range-copy-menu.js`, `css/range-copy-menu.css`.
It is the pattern every small menu in the app already follows (the column menu, the undo list, the
copy menu), so this one looks and behaves like them.

What that pattern gives, with no code of ours:

| Piece | Where | What it gives the menu |
|---|---|---|
| The `popover` attribute | the browser | The top layer, light dismiss on a press elsewhere, Escape, one auto popover open at a time |
| `.app-menu`, `.app-menu-item` | `css/menu.css` | The box, the rows, hover, hidden and disabled items, the backdrop, and on a phone the sheet across the bottom of the screen |
| `data-action` on each item | `event-listeners-add.js` | Each item is an ordinary button through the ordinary click delegate — one handler file per action |

### 2.1 Rejected: the autocomplete popup

An earlier draft made the menu a session of the autocomplete popup (`autocomplete/autocomplete.js`),
borrowing its element, keys and outside-click dismissal. Rejected because:

- It is a completion list, and would look and behave like one rather than like the app's menus.
- Everything it would have lent — closing on a press elsewhere, Escape, only one open at a time — the
  popover already does, with no code.
- It meant adding a new kind to a 324-line module, which was already a candidate for splitting.

The one thing lost is moving between items with the arrow keys; Tab moves between them instead, as
it does in the column menu. `autocomplete.js` is not touched by this plan.

### 2.2 It is declared inside the note's modal, and has to be

`#file-content-modal` is opened with `showModal()`, which makes everything outside it inert. A
popover declared outside the dialog is painted in the top layer, looks right, and swallows every
click — CLAUDE.md records exactly that failure from the column picker. **A popover declared inside
the dialog is not inert.** Checked in Chromium before this plan was written:

| Case | Result |
|---|---|
| Popover inside the modal dialog, anchored to a span in it | Clickable; flush under the span |
| The dialog's content scrolled with it open | Stays with the span, with no code |
| Escape with it open | Closes the popover only; the dialog stays open |
| Popover outside the modal dialog | Click blocked |

And with `.app-menu`'s `::backdrop` drawn — checked separately, since the table above used a bare
popover. The backdrop does not swallow presses: the press light-dismisses the menu and still reaches
what is under it.

| Press, with the menu open | Result |
|---|---|
| The same pill | Menu closes, the pill's click fires — so the handler reopens it |
| Another pill | That pill's click fires — the menu reopens under it in one press |
| The note's text | Menu closes; the note stays open |
| Outside the modal box | The click reaches the dialog, so the note closes — as today |
| A menu item | The item's click fires |

So the menu goes in `index.html` **as a direct child of `#file-content-modal`, after
`#moving-file-content-container`**, with a comment saying why. Not inside `#modal-content-text`,
which `doClose()` and `load-file-content.js` empty with `innerHTML = ''`; and not inside
`#moving-file-content-container`, which carries the view-transition name, so the menu stays out of
the open and close animation's snapshot. The modal's own close-on-outside-press
(`handeCloseModalOutside`) only fires when the press lands on the dialog element itself, so a press
on a menu item does not close the note.

### 2.3 Anchored to the pill, as its `source`

The handler opens the menu with `showPopover({ source: pill })`, and `property-value-menu.css` sets
`position-anchor: auto` on it. The `source` makes the pill the popover's invoker, and an invoker is
the popover's implicit anchor, so `anchor(bottom)` and `anchor(left)` resolve against the pill with
no `anchor-name` written anywhere. Checked in Chromium (158) before this was written: the menu sits
flush under the pill, and Escape puts focus back on it.

- **No anchor name to manage.** Nothing is written on the pill and nothing has to be taken off the
  last one, so there is no module variable for anchoring.
- **The tooltip cannot clash with it.** `tooltip.js` writes `anchor-name` inline on whatever it
  points at; with no named anchor here, there is nothing for that to overwrite. So the pill keeps
  its `data-tip`.
- **It moves with the pill** as the note scrolls (§2.2's second row) — anchored to the pill rather
  than to a proxy parked over it. The column menu needs a proxy only because its header is moved by
  a transform, which a pill is not.
- **Focus comes back to the pill** when the popover closes, because the pill invoked it. That is
  what a button makes possible and a span did not (§1.0).

---

## 3. The new and changed files, and where they live

```
index.html                                                     changed: the menu, inside #file-content-modal
public/style.css                                               changed: @import of the new CSS file
public/css/property-value-menu.css                             new: where the menu hangs from
public/css/frontmatter-properties.css                          changed: the pill as a button, the copied tick
public/js/ui/ui-functions-click/property-value-menu.js         new: the pill's press — opens the menu
public/js/ui/ui-functions-click/property-filter-click.js       changed: the filter item's handler
public/js/ui/ui-functions-click/property-value-copy.js         new: the "copy" item's handler
public/js/ui/ui-functions-render/render-frontmatter-properties.js   changed: a button, data-action, data-tip, no '' pill
public/js/ui/event-listeners-add.js                            changed: the action map
manifest.json                                                  changed: minor version
```

**Why there.** `ui-functions-click/` holds one file per user action, and this feature is three: open
the menu, filter, copy. The range copy menu keeps its items' handlers in the same file as its
opener because they are one line each; here the two items each have real work, and "add a property
filter" already has its own file, so each action keeps one. Nothing goes into `services/`: none of it
is business logic, and the filter's own logic already lives in `ui-functions-search/`. The menu's CSS
is a new component file, as CLAUDE.md asks, holding only where it hangs from — the look is
`menu.css`'s. The tick belongs to the pill, so its CSS goes in the pill's component file.

Not created: a generic `clipboard.js`. CLAUDE.md says not to make a helper for logic used once, and
the two copies the app already has each need something different (§4.5).

---

## 4. Each piece

### 4.1 `render-frontmatter-properties.js`

In `renderPill()`:

- The `<span>` becomes `<button type="button">`, keeping its classes (`tag tag-pill`) so it looks as
  it did.
- `data-action="property-filter"` becomes `data-action="property-value-menu"`.
- `data-tip` stays, reworded to `property actions`: it described the press, and the press now opens a
  menu. The value it used to name moves into the filter item's label (§1).
- Add `aria-haspopup="menu"`.
- `data-property` and `data-value` stay exactly as they are — the menu reads them, and they are
  already escaped.

In `renderPropertyValue()`, an empty string returns `''`, as `null` does (§1). Update the JSDoc of
both, which say a press filters and that a pill is a span.

In `frontmatter-properties.css`, the pill as a button: `border: none` and `text-align: start`.
`base.css` already gives every button the surrounding font, and `.tag`/`.tag-pill` its colours,
padding and size — check in a screenshot that it is indistinguishable from before, and that its
focus ring reads well.

### 4.2 `index.html`

A direct child of `#file-content-modal`, after `#moving-file-content-container` (§2.2):

```html
<!-- The menu a front matter value pill opens in the HTML view. In the dialog because showModal()
     makes everything outside it inert: a popover out there paints and takes no clicks. Outside
     #moving-file-content-container, whose content is cleared and whose box the open and close
     animation snapshots. plans/completed/property-value-menu.md §2.2. -->
<div id="property-value-menu" class="app-menu" popover>
  <button type="button" class="app-menu-item" data-action="property-value-filter"></button>
  <button type="button" class="app-menu-item" data-action="property-value-copy">copy</button>
</div>
```

### 4.3 `ui-functions-click/property-value-menu.js` (new)

```js
/**
 * Opens the action menu under a front matter value pill in the note's HTML view.
 * @param {MouseEvent} evt
 * @param {HTMLElement} pill - The pill, carrying data-property and data-value.
 * @returns {void}
 */
export function handlePropertyValueMenuOpen(evt, pill) { … }
```

- Copies `data-property` and `data-value` onto the menu, as the column menu writes its
  `data-property` — the item handlers read them back from there.
- Writes the filter item's label: `filter ${property}`, as `textContent` (§7.1).
- Keeps the pill in a module variable, for copy to put its tick on (§4.5). Nothing else needs it:
  the anchor is the popover's `source`.
- `showPopover({ source: pill })` (§2.3), then focuses the first item, as the column menu does, so
  Tab moves through the items and Enter chooses one.

Also exports `propertyValueMenuPill()` for copy, and nothing else: the menu element itself is looked
up by id where needed, as `range-copy-menu.js` does.

### 4.4 `ui-functions-click/property-filter-click.js` (changed)

**Built differently from the first draft of this section.** `handlePropertyFilterClick` and its
`property-filter` action are not only the pill's: the load message's issue nudges (`2 yaml errors`,
in `load-progress-finish.js` and `output-report.js`) press it with `data-property` and `data-value` on
the nudge itself. Turning it into the menu item's handler broke them, which level 1 caught. So it is
left as it was, and the file gains `handlePropertyValueFilter`, the filter item's handler: it closes
the menu and calls `handlePropertyFilterClick` with the menu as the element carrying the pair.

### 4.5 `ui-functions-click/property-value-copy.js` (new)

```js
/**
 * The "copy" item: puts the menu's value on the clipboard through the browser's copy event, closes
 * the menu, and ticks the pill for a moment.
 * @returns {void}
 */
export function handlePropertyValueCopy() { … }
```

**Through the `copy` event, not `navigator.clipboard.writeText`.** The table's copy settled this (see
`cell-range-copy.js` and CLAUDE.md, *Range selection*): the async API needs a secure context and the
app may be opened from `file://`, where the event needs nothing. So: a one-shot `copy` listener that
sets `text/plain` to the value and calls `preventDefault()`, then `document.execCommand('copy')`,
then the listener removed in a `finally`. The flowchart's code button uses `writeText`; that is not
copied here, for that reason.

- **User activation:** the item is chosen by a click, or by Enter on the focused button, and both
  grant it, so `execCommand('copy')` is allowed — the condition the table's copy menu relies on.
- **It ends the table's copy outline, and should.** `handleRangeCopy` is the document's other `copy`
  listener; with focus in the modal it is "someone else's copy", so it calls `clearCopiedCells()` and
  leaves the clipboard alone. CLAUDE.md: the outline goes with "another copy, here or anywhere in the
  page". Do not stop the event's propagation — that would leave the outline claiming a clipboard
  that no longer holds it.
- **The order of the two listeners is relied on.** Both are on `document`; `handleRangeCopy` was
  added at start-up, so it runs first, and in this case it returns without `preventDefault()` or
  setting any data. The one-shot listener, added later, runs second and has the last word. Say so in
  a comment beside it.

**The sign that it worked is on the pill.** The menu has closed by the time the copy is done, and the
pill is where the eye already is. The report line, where the table's copy reports, sits behind the
open modal, so it is not used. The handler sets `data-copied` on the pill and removes it after
1.5s — the flowchart code button's `TICK_MS`, so both copies tick for the same time.

In `frontmatter-properties.css`:

- The pill gets `position: relative`, and `[data-copied]::after` draws a small tick **as a badge over
  its top-right corner**, absolutely positioned — the badge language the app already uses for the
  padlock on a locked column and the × on the copy button. Over the corner, not beside the text, so
  the pill does not grow and the pills after it do not move.
- The pill's text is never changed: `data-value` and the text are the value, and nothing reads the
  tick back.
- The tick is `content: '✓'` on a pseudo-element rather than an `<svg><use>`: a pseudo-element cannot
  hold markup, and adding a hidden `<svg>` to every pill in every note to show it on one is the
  larger cost. If it does not sit well beside the app's drawn icons, the alternative is a
  `mask-image` of the tick symbol on the same pseudo-element.
- **How the tick looks is to be decided from screenshots, not from this plan.** Its size, where it
  sits on the corner, its colours against a pill in both themes, and whether `✓` or the drawn symbol
  reads better are all open. Take a screenshot of a ticked pill in light and dark, on a short value
  and on a long one that wraps, and settle the look from those before the feature is called done.

### 4.6 `css/property-value-menu.css` (new)

Where the menu hangs from, and nothing else — as `range-copy-menu.css` is:

```css
#property-value-menu {
    position: fixed;
    position-anchor: auto;   /* the pill, as the popover's source — §2.3 */
}

/* Above the small-screen breakpoint only, as menu.css requires of every menu: below it the menu is
   a sheet across the bottom, and an id-level rule here would outrank the sheet's insets. */
@media (min-width: 601px) {
    #property-value-menu {
        inset: auto;
        top: anchor(bottom);
        left: anchor(left);
        margin: 4px 0 0;
        position-try-fallbacks: flip-block, flip-inline;
    }
}
```

The fallbacks open it upwards near the bottom of the modal and leftwards near its right edge. Add the
`@import` to `public/style.css` beside `range-copy-menu.css`.

### 4.7 `event-listeners-add.js`

In `clickActionHandlers`, keep `'property-filter': handlePropertyFilterClick` (§4.4) and add:

```js
'property-value-menu': handlePropertyValueMenuOpen,
'property-value-filter': handlePropertyValueFilter,
'property-value-copy': handlePropertyValueCopy,
```

and the imports to match. Nothing else: dismissal and Escape are the browser's.

### 4.8 `manifest.json`

Bump the minor version, as every change does.

---

## 5. Checking it

**Screenshots, as CLAUDE.md asks for a new feature** — of the menu open under a pill in the HTML
view; the pill beside a `#tag` pill, to see the button looks as the span did, and focused from the
keyboard, to see its ring; under a pill near the bottom of the modal (flipped up); under a pill near the right edge
(flipped left); after scrolling the note with the menu open, to see it stay with its pill; at phone
width, where it is the bottom sheet; and of a pill wearing the copied tick (§4.5). Look too at
`.app-menu`'s backdrop over the open modal — the column menu has the same backdrop over the table,
and it should read the same here.

**One new level-2 spec, `tests/2-behaviour/64-property-value-menu.spec.js`** — no spec covers the
properties panel today, so this is a new area rather than a test squeezed into another one. Level 2,
because nothing here writes a note. It holds the things that could break silently:

1. A press on a pill opens the menu with `filter people` and `copy`, and adds **no** filter.
2. The filter item adds the `property:value` filter the press used to add, and closes the menu.
3. `copy` puts the value on the clipboard (read with `navigator.clipboard.readText()` after granting
   `clipboard-read` in the test's context), closes the menu, and puts `data-copied` on the pill.
4. `key: ""` draws no pill.
5. Escape closes the menu, **leaves the note open, and puts focus back on the pill**.
   From the keyboard: focus the pill, Enter opens the menu with its first item focused.
6. A press elsewhere in the modal closes it.
7. **An item can actually be pressed** — 2 and 3 cover it, and are the test that fails if the menu is
   ever moved outside the dialog (§2.2). Press with `locator.click()`, never `dispatchEvent`, which
   would reach an inert element and pass anyway.

Run: `npm test tests/2-behaviour/64-property-value-menu.spec.js` — level 1 plus the new spec.

---

## 6. CLAUDE.md, when it is built

- Add rows to the file map for `property-value-menu.js`, `property-value-copy.js` and
  `css/property-value-menu.css`.
- One paragraph, near *A view's own control row* or as its own short heading: **a menu opened from
  inside the note's modal is an `.app-menu` popover declared inside `#file-content-modal`** — inside
  because `showModal()` makes everything else inert, and a popover rather than a dialog because a
  popover inside the dialog is not. And: **opened with `showPopover({ source })` from a button, it
  needs no `anchor-name`** — `position-anchor: auto` finds the invoker, and focus returns to it on
  close. That is the rule this plan finds; without it the next menu in the
  modal is declared beside the others at the bottom of `index.html`, and swallows every click.

Move this plan to `plans/completed/` when it is done.

---

## 7. Follow-up: a shorter filter label, and links for a value that looks like one

Added after the menu was built.

### 7.1 The filter item says `filter people`, not `filter people: ann`

The value was in the label to replace the tooltip it used to sit in. But a value can be a sentence or
a URL, which made the menu as wide as the value, and the value is already on the pill the menu hangs
from. So the label names the property only.

### 7.2 Call, email and open link

Three more items, each **shown only when the value looks like the thing**, after `copy`:

| Item | Shown when the value… | `href` |
|---|---|---|
| call phone number | has at least 6 digits, and is neither a date nor a link | `tel:` + every digit in the value, keeping a leading `+` |
| send email | contains `@` | `mailto:` + the value, as written |
| open link | contains `https://`, `http://` or `www.` | the value, as written — with `https://` in front when it starts `www.` |

- **False positives are accepted.** An item that shows for a value that is not really a phone number
  costs nothing: nobody has to press it. A date is the one exclusion, because dates are among the
  commonest front matter values and most have six or eight digits — a value shaped like a date,
  optionally with a time after it, offers no call. The shapes: numbers in either order separated by
  `-`, `/` or `.` (the same one twice) — `2026-12-01`, `2026.12.01`, `01/12/2026`, `1.12.26` — and
  a month name — `1 Dec 2026`, `1st December 2026`, `Dec 1, 2026`. Loose on purpose: a phone number
  written in one of those shapes loses its call item, the cheaper mistake. **Nor does a value offered as a link**: an order
  number or a date in a URL easily makes six digits, and a link is never also a phone number.
- **The whole value, not a part of it.** A list is already one pill per item, so a pill is one
  value. A phone number is written with spaces, brackets and dashes, so `tel:` takes its digits;
  email and links are **not normalised** — the value goes into the `href` as the note writes it. The
  user owns the value, and may be using URL forms the app should not second-guess. The cost is
  theirs to see: `ann@example.com (work)` makes a mailto the mail app rejects, fixed in the note.
  **One exception, asked for after the first build: a value starting `www.` is given `https://`.**
  Without a scheme the browser reads `www.example.com` as a path inside the app, so "open link" went
  nowhere. Only at the start of the value: `see www.example.com` goes in as written.
- **What counts as a web link is the browser's answer, not a pattern's.** A value mentioning
  `https://`, `http://` or `www.` offers "open link" only when the browser's own URL parser reads its
  `href` as `http:` or `https:` — one `new URL()` per menu opening. A value with no scheme of its own
  (`see https://…`) is read against an https base, so it is still offered as written. Matching the
  scheme as text was tried first and missed what the parser forgives: a tab inside `javascript:`, or
  a control character before it. This is consistency with how the link will be followed, not a
  security boundary — the note's body renders its own links and HTML, which is a wider question.
  `tel:` and `mailto:` need nothing: the app writes the scheme itself.
- **Links, not buttons.** Each item is an `<a class="app-menu-item">` whose `href` is set when the
  menu opens, so the browser does the calling, emailing and opening; there is no code for any of
  them. `hidden` when the value does not match, as the column menu hides its items.
- **`tel:` and `mailto:` carry `target="_self"`.** `index.html` has `<base target="_blank">`, which is
  why links open in a new tab — right for "open link", but for the other two Chrome opens an empty
  tab beside the phone or mail app. The override is the one `render-internal-link.js` already uses.
  For the same reason those two do not wear the new-tab glyph `links.css` puts after every link;
  "open link" keeps it, since it does open a tab.
- **Pressing one closes the menu.** A press on a link does not close the popover it is in, so each
  carries `data-action="property-value-link"`, whose handler only calls `hidePopover()` and leaves
  the click to go on.
- **What a value offers is a pure function**, `services/value-links.js`: a value in, three `href`s or
  `null` out, tested in node with no browser.

Files: `services/value-links.js` (new); `index.html`, the three items; `property-value-menu.js`, the
`href`s and `hidden` on opening, and `closePropertyValueMenu` for the links' action;
`property-value-menu.css`, a link drawn as a menu item; `event-listeners-add.js`, the action. Tests:
`tests/2-behaviour/64-property-value-menu.spec.js` gains the detection cases (node only) and one
case that the right items show with the right `href`s and that "open link" opens a tab.

