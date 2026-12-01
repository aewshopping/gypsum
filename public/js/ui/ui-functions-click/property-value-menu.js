/**
 * @file The menu a front matter value pill opens in the note's HTML view: filter by the value, or copy
 * it. The menu is declared inside #file-content-modal — see index.html for why.
 *
 * Opened with the pill as its source, which makes the pill the menu's anchor (position-anchor: auto in
 * property-value-menu.css) and puts focus back on it when the menu closes. So nothing here writes an
 * anchor-name, and the pill's tooltip, which does, cannot clash with it.
 *
 * No toggle-closed: light dismiss has already closed the menu by the time a second press on the same
 * pill arrives, so reopening is all that is left — as handleColumnMenuOpen does.
 */

let _pill = null;   // the pill the menu was last opened from, for copy's tick

/**
 * Opens the action menu under a front matter value pill.
 * @param {MouseEvent} evt
 * @param {HTMLElement} pill - The pill, carrying data-property and data-value.
 * @returns {void}
 */
export function handlePropertyValueMenuOpen(evt, pill) {
    const menu = document.getElementById('property-value-menu');
    const { property, value } = pill.dataset;

    menu.dataset.property = property;
    menu.dataset.value = value;
    menu.querySelector('[data-action="property-value-filter"]').textContent = `filter ${property}: ${value}`;

    _pill = pill;
    menu.showPopover({ source: pill });
    menu.querySelector('.app-menu-item').focus();
}

/**
 * @returns {HTMLElement|null} The pill the menu was last opened from.
 */
export function propertyValueMenuPill() {
    return _pill;
}
