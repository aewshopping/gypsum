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
- **A second press on the same pill reopens the menu**, rather than toggling it shut. The press
  outside the menu closes it, as every popup's does, and the pill's own handler then opens a new one
  in the same place. Toggling would need a special case in the shared outside-click check for one
  kind of popup; reopening is harmless.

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

## 2. The popup: the autocomplete's, not a new one

**Decided: the menu is a session of the autocomplete popup**, the same way the "create this note"
offer already is (`_maybeOpenCreatePopup()` in `autocomplete/autocomplete.js`). That offer is the
precedent that matters: it is a one-item popup which completes nothing and performs an act, and it
already shares the popup element, the keys, the outside-click dismissal and the styling with the
completions. A two-item menu is the same shape with one more item.

What is reused, with no change:

| Piece | File | What it gives the menu |
|---|---|---|
| `createPopup()`, `destroyPopup()`, `moveActiveItem()` | `autocomplete/popup.js` | The `.ac-picker-popup` element, its items, `mousedown` selection that does not steal focus |
| `handlePopupKeydown()` | `autocomplete/keyboard-nav.js` | Escape, Up/Down, Tab, Enter on an active item |
| `handleAutocompleteKeydown()`, `handleAutocompleteClickOutside()` | `autocomplete/autocomplete.js` | Already first in `keyDownDelegate` and `clickDelegate` — so Escape closes the menu, and any press elsewhere does too |
| `.ac-picker-popup`, `.ac-picker-item`, the `@position-try` fallbacks | `css/ac-picker.css` | The look, hover and active rows, `z-index`, flipping up or left near an edge |

Why not a `<dialog>`, a `popover`, or the column menu's pattern: each would be a second
open/close/dismiss/keys story for a two-item list, and one popup session means **only one popup is
ever open** — opening the menu while a completion is showing closes the completion, for free.

What is *not* reused: the completion logic — `query-detect.js`, `filterItems()`, `replace.js`,
`textBeforeCaret()` — and `#ac-proxy` with `movePopupAnchor()` (§2.2).

### 2.1 The change to `autocomplete.js`

One new export, one new kind, one new session variable. Roughly 25 lines.

```js
let _onChoose = null;       // function(string): void — what an 'action' popup does with its item

/**
 * Opens a menu of actions in the shared popup, anchored to an element. Nothing is completed or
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
- `_dismiss()` clears `_onChoose` with the rest, and takes the anchor name off the pill (§2.2).
- **Selection:** both selection paths reach the action. In `handleAutocompleteKeydown`'s `select`
  branch, `_kind === 'action'` calls a new `_chooseAction(item)` beside the existing `create-link`
  branch; `openActionMenu` passes `_chooseAction` as `createPopup`'s `onSelect` for the mouse.
  `_chooseAction` takes `_onChoose`, dismisses, then calls it — dismiss first, so whatever the action
  renders never finds a stale popup.
- **Escape closes the menu and leaves the note open.** `handleAutocompleteKeydown` runs first in
  `keyDownDelegate` and prevents Escape's default, which is what stops the dialog's `cancel`. The
  editor's popup lives in this same dialog and already depends on it: `22-tag-autocomplete.spec.js`
  presses Escape on the popup and then goes on typing in the same open note. Nothing new is needed;
  §5 keeps a test so the menu goes on holding it.
- **Enter with nothing active** already dismisses for every context but the editor
  (`_context !== 'editor'`), which is right here.
- **Update the `@file` comment**: the module owns "the popup session", and an action menu is now one
  of the things that session can be.

### 2.2 Anchored to the pill itself, not to `#ac-proxy`

**Decided: the pill is the anchor.** `openActionMenu` sets `anchorEl.style.anchorName =
'--ac-action-menu'` and passes `'--ac-action-menu'` as `createPopup`'s `anchorName`, which already
sets `position-anchor` on the popup. `_dismiss()` removes the inline `anchor-name` again, so only one
element ever carries the name.

Why not `#ac-proxy`: it is a fixed-position marker placed at viewport coordinates once, when the popup
opens. The completions move it again on every keystroke; nothing would move it for the menu. Scroll
the note with the menu open and the menu would stay where it was while the pill moved away. An
element anchored to the pill itself is kept with it by the browser's anchor positioning as the
dialog's content scrolls — no scroll listener, no re-measuring. It also sits flush under the pill's
real bottom edge, where the proxy is `1lh` tall and would have put the menu a little into it.

**It is only safe because the pill loses its `data-tip`** (§4.1). The tooltip sets `anchor-name`
inline on whatever it points at, which would overwrite this one — the same reason `ac-picker.css`
anchors the searchbox popup to `.searchbox-container` rather than to `#searchbox`. If the pill ever
gains a tooltip again, this has to move to a wrapper.

`popup-anchor.js` is not touched.

### 2.3 The change to `ac-picker.css`

`.ac-picker-popup` has `min-width: 180px`, sized for note names. Two short labels want less:

```css
/* A menu of actions rather than a list to complete from: two short labels, not note names. */
.ac-picker-popup[data-kind="action"] {
    min-width: auto;
}
```

The `top: anchor(bottom)`, `left: anchor(left)` and the flip-up and flip-left fallbacks already in
`.ac-picker-popup` work against any anchor, so the pill needs nothing more. Kept in `ac-picker.css`
beside the `create` kind, since it is the same component.

---

## 3. The new and changed files, and where they live

```
public/js/autocomplete/autocomplete.js                         changed: openActionMenu, 'action' kind
public/css/ac-picker.css                                       changed: [data-kind="action"]
public/js/ui/ui-functions-click/property-value-menu.js         new: the pill's press — opens the menu
public/js/ui/ui-functions-click/property-filter-click.js       changed: a plain function, no longer a handler
public/js/ui/ui-functions-click/property-value-copy.js         new: copy — the value onto the clipboard
public/js/ui/ui-functions-render/render-frontmatter-properties.js   changed: data-action, data-tip
public/css/frontmatter-properties.css                          changed: the copied tick
public/js/ui/event-listeners-add.js                            changed: the action map
```

**Why there.** `ui-functions-click/` holds one file per user action, and this feature is three
actions: open the menu, add to filter, copy. Each gets its own file there, and the two menu items
are kept apart from the menu so either can be reached from somewhere else later without the menu.
The generic popup machinery stays in `autocomplete/`, which already owns the popup session for every
host — putting an `openActionMenu` anywhere else would be a second owner of `_popup`, and the
"only one popup open" guarantee would go with it. Nothing goes into `services/`: none of it is
business logic, and the filter's own logic already lives in `ui-functions-search/`. The tick belongs
to the pill, so its CSS goes in the pill's component file, `frontmatter-properties.css`.

Not created: a generic `clipboard.js`. CLAUDE.md says not to make a helper for logic used once, and
the two copies the app already has each need something different (§4.4).

---

## 4. Each piece

### 4.1 `render-frontmatter-properties.js`

In `renderPill()`:

- `data-action="property-filter"` becomes `data-action="property-value-menu"`.
- `data-tip="search ${property}: ${value}"` is **removed**. It described the press, and the press no
  longer searches; the menu now says what is on offer, at the moment it matters. Removing it is also
  what lets the pill be the menu's anchor (§2.2).
- Add `aria-haspopup="menu"`, which costs nothing and says what the press does.
- `data-property` and `data-value` stay exactly as they are — both menu items read them, and they are
  already escaped.

Update the JSDoc of `renderPill()` and `renderPropertyValue()`, which both say a press filters.

### 4.2 `ui-functions-click/property-value-menu.js` (new)

The handler the delegate calls. Thin, as an event handler must be:

```js
const ACTIONS = {
    'add to filter': pill => addPropertyFilter(pill.dataset.property, pill.dataset.value),
    'copy': copyPropertyValue,
};

/**
 * Opens the action menu under a front matter value pill in the note's HTML view. A pill with an
 * empty value has nothing to filter by, so it offers copy alone.
 * @param {MouseEvent} evt
 * @param {HTMLElement} target - The pill, carrying data-property and data-value.
 * @returns {void}
 */
export function handlePropertyValueMenu(evt, target) {
    const labels = Object.keys(ACTIONS).filter(label => target.dataset.value || label === 'copy');
    openActionMenu(labels, target, label => ACTIONS[label](target));
}
```

Each action is handed the pill: add to filter reads the two strings off it, and copy needs the
element as well, to put its tick on (§4.4). The label is the key, so the order of the menu is the
order of this object, and a third item later is one line here. Labels pass through `createPopup`'s
`highlightMatch` with an empty query, which escapes them and highlights nothing.

### 4.3 `ui-functions-click/property-filter-click.js` (changed)

`handlePropertyFilterClick(evt, target)` becomes `addPropertyFilter(property, value)`: the same two
lines, taking the two strings rather than reading them off an element. It is no longer in the
delegate's map. Keep the file and its name — it is still "add a property filter" — and update its
JSDoc. The `console.error` guard goes: the menu only offers this item when there is a value, and
CLAUDE.md asks for no error handling for impossible cases.

### 4.4 `ui-functions-click/property-value-copy.js` (new)

```js
/**
 * Puts a front matter value pill's value on the clipboard, through the browser's copy event, and
 * ticks the pill for a moment.
 * @param {HTMLElement} pill - The pill, carrying data-value.
 * @returns {void}
 */
export function copyPropertyValue(pill) { … }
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

**The sign that it worked is on the pill.** The menu has closed by the time the copy is done, and the
pill is where the eye already is. The report line, where the table's copy reports, sits behind the
open modal, so it is not used. `copyPropertyValue` sets `data-copied` on the pill and removes it after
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
view; under a pill near the bottom of the modal (the flip-up fallback); under a pill near the right
edge (flip-left); **after scrolling the note with the menu open**, to see it stay with its pill
(§2.2); and of a pill wearing the copied tick.

**One new level-2 spec, `tests/2-behaviour/64-property-value-menu.spec.js`** — no spec covers the
properties panel today, so this is a new area rather than a test squeezed into another one. Level 2,
because nothing here writes a note. It holds the things that could break silently:

1. A press on a pill opens a menu of `add to filter` and `copy`, and adds **no** filter.
2. `add to filter` adds the `property:value` filter the press used to add, and closes the menu.
3. `copy` puts the value on the clipboard (read with `navigator.clipboard.readText()` after granting
   `clipboard-read` in the test's context), closes the menu, and puts `data-copied` on the pill.
4. A pill with an empty value offers `copy` alone.
5. Escape closes the menu **and leaves the note open**.
6. A press elsewhere in the modal closes it.

Not tested: the arrow keys and Tab, which are the completions' and already covered by
`22-tag-autocomplete.spec.js`; the menu following its pill on scroll, which is the browser's anchor
positioning and is checked by the screenshot.

Run: `npm test tests/2-behaviour/64-property-value-menu.spec.js tests/2-behaviour/22-tag-autocomplete.spec.js`
— level 1, the new spec, and the autocomplete's spec, since its session gained a kind.

---

## 6. CLAUDE.md, when it is built

- The file map's `public/js/autocomplete/` row: "The completion popup: one session, three hosts" →
  one session, and an action menu as well as the three completion hosts.
- Add rows for `property-value-menu.js` and `property-value-copy.js`.
- A short section, under the autocomplete's paragraph in *What a table cell may contain* or as its
  own heading, saying: **an action menu is a session of the autocomplete popup, `_kind = 'action'`,
  anchored to the element pressed (which must therefore carry no `data-tip`), and a new menu of that
  size is a new `openActionMenu` caller, not a new popup.** That is the rule this plan exists to set;
  without it the next menu gets built from scratch.

Move this plan to `plans/completed/` when it is done.
