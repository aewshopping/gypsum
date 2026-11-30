# Plan: an action menu on a front matter value in the note's HTML view

Status: **not started**

---

## 1. What this delivers

In the open note's HTML view, the properties panel draws each front matter value as a pill
(`renderFrontmatterProperties()` in `ui-functions-render/render-frontmatter-properties.js`). Today a
press on a pill adds a `property:value` filter, every time, with nothing asked.

After this change a press opens a small menu under the pill with two items:

- **add to filter** — what the press does today, unchanged: `parseSearchString(value, property)`
  then `addFilterThenFindMatches()`. The file list re-renders under the open modal.
- **copy** — puts the pill's value on the clipboard, as plain text, and the pill wears a tick for a
  moment to say so.

- **Left click only.** It is the pill's ordinary press, through the ordinary `click` delegate. No
  `contextmenu` listener, and right click keeps the browser's own menu.
- **Labels are lower case** — `add to filter` and `copy` — as every other menu in the app is
  (`copy with headers`, `delete column`, `remove from layout`).
- **One pill, one value.** A list is already drawn as one pill per item, so copy copies that item
  and add to filter filters by that item, as the press does today. An object value is already
  drawn as its JSON text and is copied as that text.
- **Copy copies the value only**, not `people: ann`. The value is what a person pastes somewhere
  else; the `property:value` form is the search box's syntax and add to filter is the way to that.
- **A pill whose value is empty offers copy alone.** There is nothing to filter by, and an item that
  silently does nothing is worse than no item.
- **A second press on the same pill reopens the menu**, rather than toggling it shut. The browser's
  light dismiss closes the popover on the press, and the pill's handler then opens it again in the
  same place — the column menu has exactly this, and says so in `handleColumnMenuOpen`.
- **The history view gets it too.** A past version is drawn into the same modal through the same
  `parseContent()`, so its pills open the same menu.

**Out of scope:** a third item; the same menu on the tag pills in the note's body; a menu anywhere
outside the properties panel.

**Deliberately left out, possibly revisited later: opening the menu from the keyboard.** A pill is a
`<span>` and takes no focus today, so this is no regression — but a menu is exactly the kind of
control that ought to be reachable from the keyboard, and making the pills focusable is the change
that would allow it.

### 1.1 To consider: a different look for front matter pills

After this change two pills that look alike do different things. A `#tag` pill in the note's body
still filters on one press; a front matter pill opens a menu. That is accepted for now. The obvious
way to deal with it, if it proves confusing, is to **give the front matter pills a visibly different
look** from tag pills, so the different behaviour is signalled before the press. Not decided whether
separating them visually is wanted — note it, try the feature, and come back to it.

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

So the menu goes in `index.html` **inside `#file-content-modal`**, with a comment saying why. The
modal's own close-on-outside-press (`handeCloseModalOutside`) only fires when the press lands on the
dialog element itself, so a press on a menu item does not close the note.

### 2.3 Anchored to the pill itself

The handler writes `anchor-name: --property-value-menu` inline on the pressed pill, and
`property-value-menu.css` sets `position-anchor: --property-value-menu` on the menu. Anchored to the
pill rather than to a proxy parked over it, because the browser then keeps the menu with the pill as
the note scrolls (§2.2's second row) — the column menu needs a proxy only because its header is moved
by a transform, which a pill is not.

- **Only one element may carry the name.** The handler remembers the pill it last anchored to and
  removes the inline `anchor-name` from it before writing it on the new one. A pill left carrying it
  after the menu closes is harmless: nothing else uses the name.
- **It is only safe because the pill loses its `data-tip`** (§4.1). The tooltip writes `anchor-name`
  inline on whatever it points at, which would overwrite this one — the reason `ac-picker.css`
  anchors the searchbox popup to `.searchbox-container` rather than to `#searchbox`. If the pill ever
  gains a tooltip again, the anchor has to move to a wrapper.

---

## 3. The new and changed files, and where they live

```
index.html                                                     changed: the menu, inside #file-content-modal
public/style.css                                               changed: @import of the new CSS file
public/css/property-value-menu.css                             new: where the menu hangs from
public/css/frontmatter-properties.css                          changed: the copied tick
public/js/ui/ui-functions-click/property-value-menu.js         new: the pill's press — opens the menu
public/js/ui/ui-functions-click/property-filter-click.js       changed: the "add to filter" item's handler
public/js/ui/ui-functions-click/property-value-copy.js         new: the "copy" item's handler
public/js/ui/ui-functions-render/render-frontmatter-properties.js   changed: data-action, data-tip
public/js/ui/event-listeners-add.js                            changed: the action map
manifest.json                                                  changed: minor version
```

**Why there.** `ui-functions-click/` holds one file per user action, and this feature is three: open
the menu, add to filter, copy. The range copy menu keeps its items' handlers in the same file as its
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

- `data-action="property-filter"` becomes `data-action="property-value-menu"`.
- `data-tip="search ${property}: ${value}"` is **removed**. It described the press, and the press no
  longer searches; the menu now says what is on offer, at the moment it matters. Removing it is also
  what lets the pill be the menu's anchor (§2.3).
- Add `aria-haspopup="menu"`, which costs nothing and says what the press does.
- `data-property` and `data-value` stay exactly as they are — the menu reads them, and they are
  already escaped.

Update the JSDoc of `renderPill()` and `renderPropertyValue()`, which both say a press filters.

### 4.2 `index.html`

Inside `#file-content-modal`, after its content:

```html
<!-- The menu a front matter value pill opens in the HTML view. Inside the dialog because
     showModal() makes everything outside it inert: a popover out there paints and takes no
     clicks. plans/property-value-menu.md §2.2. -->
<div id="property-value-menu" class="app-menu" popover>
  <button type="button" class="app-menu-item" data-action="property-value-filter">add to filter</button>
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
- Moves the anchor name to this pill (§2.3), and keeps the pill in a module variable — the same
  arrangement as the column menu's `_anchorCell`. Copy reads it to put its tick on (§4.5).
- Hides "add to filter" when the value is empty: `item.hidden = !pill.dataset.value`. Hidden, not
  greyed out — there is nothing it could ever do on that pill.
- `showPopover()`, then focuses the first visible item, as the column menu does, so Tab moves through
  the items and Enter chooses one.

Also exports `propertyValueMenuPill()` for copy, and nothing else: the menu element itself is looked
up by id where needed, as `range-copy-menu.js` does.

### 4.4 `ui-functions-click/property-filter-click.js` (changed)

`handlePropertyFilterClick` becomes the "add to filter" item's handler: it reads `data-property` and
`data-value` off `#property-value-menu` rather than off the clicked element, calls `hidePopover()`,
then filters as now. Keep the file and its name — it is still "add a property filter" — and update
its JSDoc. The `console.error` guard goes: the item is hidden when there is no value, and CLAUDE.md
asks for no error handling for impossible cases.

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
}

/* Above the small-screen breakpoint only, as menu.css requires of every menu: below it the menu is
   a sheet across the bottom, and an id-level rule here would outrank the sheet's insets. */
@media (min-width: 601px) {
    #property-value-menu {
        position-anchor: --property-value-menu;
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

In `clickActionHandlers`, replace `'property-filter': handlePropertyFilterClick` with:

```js
'property-value-menu': handlePropertyValueMenuOpen,
'property-value-filter': handlePropertyFilterClick,
'property-value-copy': handlePropertyValueCopy,
```

and the imports to match. Nothing else: dismissal and Escape are the browser's.

### 4.8 `manifest.json`

Bump the minor version, as every change does.

---

## 5. Checking it

**Screenshots, as CLAUDE.md asks for a new feature** — of the menu open under a pill in the HTML
view; under a pill near the bottom of the modal (flipped up); under a pill near the right edge
(flipped left); after scrolling the note with the menu open, to see it stay with its pill; at phone
width, where it is the bottom sheet; and of a pill wearing the copied tick (§4.5). Look too at
`.app-menu`'s backdrop over the open modal — the column menu has the same backdrop over the table,
and it should read the same here.

**One new level-2 spec, `tests/2-behaviour/64-property-value-menu.spec.js`** — no spec covers the
properties panel today, so this is a new area rather than a test squeezed into another one. Level 2,
because nothing here writes a note. It holds the things that could break silently:

1. A press on a pill opens the menu with `add to filter` and `copy`, and adds **no** filter.
2. `add to filter` adds the `property:value` filter the press used to add, and closes the menu.
3. `copy` puts the value on the clipboard (read with `navigator.clipboard.readText()` after granting
   `clipboard-read` in the test's context), closes the menu, and puts `data-copied` on the pill.
4. A pill with an empty value shows `copy` alone.
5. Escape closes the menu **and leaves the note open**.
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
  popover inside the dialog is not. That is the rule this plan finds; without it the next menu in the
  modal is declared beside the others at the bottom of `index.html`, and swallows every click.

Move this plan to `plans/completed/` when it is done.
