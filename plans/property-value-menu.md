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
- **copy** — puts the pill's value on the clipboard, as plain text.

- **Left click only.** It is the pill's ordinary press, through the ordinary `click` delegate. No
  `contextmenu` listener, and right click keeps the browser's own menu.
- **Labels are lower case** — `add to filter` and `copy` — as every other menu in the app is
  (`copy with headers`, `delete column`, `remove from layout`).
- **One pill, one value.** A list is already drawn as one pill per item, so copy copies that item
  and add to filter filters by that item, as the press does today. An object value is already
  drawn as its JSON text and is copied as that text.
- **Copy copies the value only**, not `people: ann`. The value is what a person pastes somewhere
  else; the `property:value` form is the search box's syntax and add to filter is the way to that.

**Out of scope:** opening the menu from the keyboard (a pill is a `<span>` and takes no focus today —
making pills focusable is its own change); a third item; the same menu on the tag pills in the note's
body; a menu anywhere outside the properties panel.

---

## 2. The popup: the autocomplete's, not a new one

**Decided: the menu is a session of the autocomplete popup**, the same way the "create this note"
offer already is (`_maybeOpenCreatePopup()` in `autocomplete/autocomplete.js`). That offer is the
precedent that matters: it is a one-item popup which completes nothing and performs an act, and it
already shares the popup element, the anchor, the keys, the outside-click dismissal and the styling
with the completions. A two-item menu is the same shape with one more item.

What is reused, with no change:

| Piece | File | What it gives the menu |
|---|---|---|
| `createPopup()`, `destroyPopup()`, `moveActiveItem()` | `autocomplete/popup.js` | The `.ac-picker-popup` element, its items, `mousedown` selection that does not steal focus |
| `#ac-proxy` and `movePopupAnchor()` | `autocomplete/popup-anchor.js` | Anchor positioning under the pill, with the flip-up and flip-left fallbacks |
| `handlePopupKeydown()` | `autocomplete/keyboard-nav.js` | Escape, Up/Down, Tab, Enter on an active item |
| `handleAutocompleteKeydown()`, `handleAutocompleteClickOutside()` | `autocomplete/autocomplete.js` | Already first in `keyDownDelegate` and `clickDelegate` — so Escape closes the menu, and any press elsewhere does too |
| `.ac-picker-popup`, `.ac-picker-item` | `css/ac-picker.css` | The look, hover and active rows, `z-index` |

Why not a `<dialog>`, a `popover`, or the column menu's pattern: each would be a second
open/close/dismiss/keys story for a two-item list, and one popup session means **only one popup is
ever open** — opening the menu while a completion is showing closes the completion, for free.

What is *not* reused: the completion logic — `query-detect.js`, `filterItems()`, `replace.js`,
`textBeforeCaret()`. The menu has no query and inserts nothing.

### 2.1 The change to `autocomplete.js`

One new export, one new kind, one new session variable. Roughly 25 lines.

```js
let _onChoose = null;       // function(string): void — what an 'action' popup does with its item

/**
 * Opens a menu of actions in the shared popup, anchored under an element. Nothing is completed or
 * inserted: choosing an item calls onChoose with it and closes the menu.
 * @param {string[]} items - The labels, in order.
 * @param {HTMLElement} anchorEl - The element the menu opens under.
 * @param {function(string): void} onChoose - Called with the chosen label.
 * @returns {void}
 */
export function openActionMenu(items, anchorEl, onChoose) { … }
```

- `_kind = 'action'`, `_context = 'menu'`, `_anchorEl = anchorEl`, `_onChoose = onChoose`.
- **Parent: `anchorEl.closest('dialog') ?? document.body`.** The HTML view is inside
  `#file-content-modal`, which is opened with `showModal()`, so a popup outside it would paint and
  swallow every click — the reason the editor's popup already lives in the dialog (see the
  `popup-anchor.js` header). Asking `closest('dialog')` rather than naming the modal also covers the
  history view, which renders through the same `parseContent()`.
- `_popup.dataset.kind = 'action'`, as the create offer sets `'create'`.
- **No item is active when it opens.** It was opened by a pointer, and an active first row would read
  as already chosen. Down arrow makes one active, as in the completions.
- `_dismiss()` clears `_onChoose` with the rest.
- **Selection:** both selection paths reach the action. In `handleAutocompleteKeydown`'s `select`
  branch, `_kind === 'action'` calls a new `_chooseAction(item)` beside the existing `create-link`
  branch; `openActionMenu` passes `_chooseAction` as `createPopup`'s `onSelect` for the mouse.
  `_chooseAction` takes `_onChoose`, dismisses, then calls it — dismiss first, so whatever the action
  renders never finds a stale popup.
- **Pressing the same pill again closes the menu.** `clickDelegate` runs
  `handleAutocompleteClickOutside` before the pill's handler, so by the time the handler runs the
  menu is already gone and it would simply reopen. So `openActionMenu` asks first: if an `'action'`
  popup is open over this same `anchorEl`, it dismisses and returns. For that, the outside-click
  check leaves an `'action'` popup alone when the press is on its own anchor — **for that kind only**:
  the searchbox and a cell are their popups' anchors too, and a press in them must go on dismissing
  as it does now.
- **Enter with nothing active** already dismisses for every context but the editor
  (`_context !== 'editor'`), which is right here.
- **Update the `@file` comment**: the module owns "the popup session", and an action menu is now one
  of the things that session can be.

### 2.2 The change to `popup-anchor.js`

`movePopupAnchor(caret)` reads `caret.getClientRects()`, and an `Element` answers the same call, so
the pill can be passed as it is. Only the JSDoc changes: `@param {Range|Element} target`.

The proxy is `1lh` tall in CSS, which is the caret's height. A pill is a little taller than a line of
the panel's text, so the menu may sit a pixel or two into the pill. **Check this with a screenshot**
(§5). If it shows, set the proxy's height from the rect inline when an `Element` is passed — not for
a caret, whose behaviour must not move.

### 2.3 The change to `ac-picker.css`

`.ac-picker-popup` has `min-width: 180px`, sized for note names. Two short labels want less:

```css
/* A menu of actions rather than a list to complete from: two short labels, not note names. */
.ac-picker-popup[data-kind="action"] {
    min-width: auto;
}
```

That is all — the rows, hover and colours are the completions'. Kept in `ac-picker.css` beside the
`create` kind, since it is the same component.

---

## 3. The new and changed files, and where they live

```
public/js/autocomplete/autocomplete.js                         changed: openActionMenu, 'action' kind
public/js/autocomplete/popup-anchor.js                         changed: JSDoc only (Range|Element)
public/css/ac-picker.css                                       changed: [data-kind="action"]
public/js/ui/ui-functions-click/property-value-menu.js         new: the pill's press — opens the menu
public/js/ui/ui-functions-click/property-filter-click.js       changed: a plain function, no longer a handler
public/js/ui/ui-functions-click/property-value-copy.js         new: copy — the value onto the clipboard
public/js/ui/ui-functions-render/render-frontmatter-properties.js   changed: data-action, data-tip
public/js/ui/event-listeners-add.js                            changed: the action map
```

**Why there.** `ui-functions-click/` holds one file per user action, and this feature is three
actions: open the menu, add to filter, copy. Each gets its own file there, and the two menu items
are kept apart from the menu so either can be reached from somewhere else later without the menu.
The generic popup machinery stays in `autocomplete/`, which already owns the popup session for every
host — putting an `openActionMenu` anywhere else would be a second owner of `_popup`, and the
"only one popup open" guarantee would go with it. Nothing goes into `services/`: none of it is
business logic, and the filter's own logic already lives in `ui-functions-search/`.

Not created: a generic `clipboard.js`. CLAUDE.md says not to make a helper for logic used once, and
the two copies the app already has each need something different (§4.4).

---

## 4. Each piece

### 4.1 `render-frontmatter-properties.js`

In `renderPill()`:

- `data-action="property-filter"` becomes `data-action="property-value-menu"`.
- `data-tip="search ${property}: ${value}"` is **removed**. It described the press, and the press no
  longer searches; the menu now says what is on offer, at the moment it matters.
- Add `aria-haspopup="menu"`, which costs nothing and says what the press does.
- `data-property` and `data-value` stay exactly as they are — both menu items read them, and they are
  already escaped.

Update the JSDoc of `renderPill()` and `renderPropertyValue()`, which both say a press filters.

### 4.2 `ui-functions-click/property-value-menu.js` (new)

The handler the delegate calls. Thin, as an event handler must be:

```js
const ACTIONS = {
    'add to filter': addPropertyFilter,
    'copy': copyPropertyValue,
};

/**
 * Opens the action menu under a front matter value pill in the note's HTML view.
 * @param {MouseEvent} evt
 * @param {HTMLElement} target - The pill, carrying data-property and data-value.
 * @returns {void}
 */
export function handlePropertyValueMenu(evt, target) {
    const { property, value } = target.dataset;
    openActionMenu(Object.keys(ACTIONS), target, label => ACTIONS[label](property, value));
}
```

The label is the key, so the order of the menu is the order of this object, and a third item later
is one line here and nothing else. Labels pass through `createPopup`'s `highlightMatch` with an empty
query, which escapes them and highlights nothing.

### 4.3 `ui-functions-click/property-filter-click.js` (changed)

`handlePropertyFilterClick(evt, target)` becomes `addPropertyFilter(property, value)`: the same two
lines, taking the two strings rather than reading them off an element. It is no longer in the
delegate's map. Keep the file and its name — it is still "add a property filter" — and update its
JSDoc. The `console.error` for a missing attribute goes: the menu's handler always passes both, and
CLAUDE.md asks for no error handling for impossible cases.

An **empty value** cannot reach here: `null` draws no pill, and an empty string draws a pill whose
value is `''`. Today that pill logs an error and does nothing. **Decided: the menu still opens on it,
copy copies `''`, and add to filter does nothing**, as now — keep the `if (!value) return;`
guard here for exactly that one case, with a comment saying which case it is.

### 4.4 `ui-functions-click/property-value-copy.js` (new)

```js
/**
 * Puts one front matter value on the clipboard, through the browser's copy event.
 * @param {string} property - The property the value belongs to, for the report line.
 * @param {string} value - The value as the pill shows it.
 * @returns {void}
 */
export function copyPropertyValue(property, value) { … }
```

**Through the `copy` event, not `navigator.clipboard.writeText`.** The table's copy settled this (see
`cell-range-copy.js` and CLAUDE.md, *Range selection*): the async API needs a secure context and the
app may be opened from `file://`, where the event needs nothing. So: a one-shot `copy` listener that
sets `text/plain` to the value and calls `preventDefault()`, then `document.execCommand('copy')`,
then the listener removed in a `finally`. The flowchart's code button uses `writeText`; that is not
copied here, for that reason.

- **User activation:** the menu chooses on `mousedown` (popup.js) or on `keydown` (Enter), and both
  grant it, so `execCommand('copy')` is allowed. This is the same condition the table's copy button
  already relies on.
- **It ends the table's copy outline, and should.** `handleRangeCopy` is the document's other `copy`
  listener; with focus in the modal it is "someone else's copy", so it calls `clearCopiedCells()` and
  leaves the clipboard alone. CLAUDE.md: the outline goes with "another copy, here or anywhere in the
  page". Do not stop the event's propagation — that would leave the outline claiming a clipboard
  that no longer holds it.
- **Say it**: ``reportAction(`copied ${property} value`)`` from `output-report.js`, the line every
  other copy reports on. The line is behind the modal while it is open, which is accepted — the
  table's copy reports in the same place and nothing here changes on screen otherwise.

### 4.5 `event-listeners-add.js`

- Import `handlePropertyValueMenu` from `./ui-functions-click/property-value-menu.js`.
- In `clickActionHandlers`, replace `'property-filter': handlePropertyFilterClick` with
  `'property-value-menu': handlePropertyValueMenu`, and drop the old import.
- Nothing else: the outside-click and the keys are already wired through the autocomplete.

### 4.6 `manifest.json`

Bump the minor version, as every change does.

---

## 5. Checking it

**Screenshots, as CLAUDE.md asks for a new feature** — of the menu open under a pill in the HTML
view; under a pill near the bottom of the modal (the flip-up fallback); and under a pill near the
right edge (flip-left). §2.2's question about the anchor's height is answered by the first.

**One new level-2 spec, `tests/2-behaviour/64-property-value-menu.spec.js`** — no spec covers the
properties panel today, so this is a new area rather than a test squeezed into another one. Level 2,
because nothing here writes a note. It holds the things that could break silently:

1. A press on a pill opens a menu of `add to filter` and `copy`, and adds **no** filter.
2. `add to filter` adds the `property:value` filter the press used to add, and closes the menu.
3. `copy` puts the value on the clipboard (read with `navigator.clipboard.readText()` after granting
   `clipboard-read` in the test's context) and closes the menu.
4. Escape closes the menu **and leaves the note open** — the one key both the popup and the dialog
   want; `handleAutocompleteKeydown` runs first and prevents the default, which is what must keep
   holding.
5. A press elsewhere in the modal closes it; a second press on the same pill closes it.

Not tested: the arrow keys and Tab, which are the completions' and already covered by
`22-tag-autocomplete.spec.js`.

Run: `npm test tests/2-behaviour/64-property-value-menu.spec.js tests/2-behaviour/22-tag-autocomplete.spec.js`
— level 1, the new spec, and the autocomplete's spec, since its session gained a kind.

---

## 6. CLAUDE.md, when it is built

- The file map's `public/js/autocomplete/` row: "The completion popup: one session, three hosts" →
  one session, and an action menu as well as the three completion hosts.
- Add rows for `property-value-menu.js` and `property-value-copy.js`.
- A short section, under the autocomplete's paragraph in *What a table cell may contain* or as its
  own heading, saying: **an action menu is a session of the autocomplete popup, `_kind = 'action'`,
  and a new menu of that size is a new `openActionMenu` caller, not a new popup.** That is the rule
  this plan exists to set; without it the next menu gets built from scratch.

Move this plan to `plans/completed/` when it is done.
