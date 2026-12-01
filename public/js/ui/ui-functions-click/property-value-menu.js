/**
 * @file The menu a front matter value pill opens in the note's HTML view: filter by the value, copy
 * it, and — when the value looks like one — call it, email it or open it. The menu is declared
 * inside #file-content-modal — see index.html for why.
 *
 * Opened with the pill as its source, which makes the pill the menu's anchor (position-anchor: auto in
 * property-value-menu.css) and puts focus back on it when the menu closes. So nothing here writes an
 * anchor-name, and the pill's tooltip, which does, cannot clash with it.
 *
 * No toggle-closed: light dismiss has already closed the menu by the time a second press on the same
 * pill arrives, so reopening is all that is left — as handleColumnMenuOpen does.
 */

import { valueLinks } from '../../services/value-links.js';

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
    menu.querySelector('[data-action="property-value-filter"]').textContent = `filter ${property}`;

    const hrefs = valueLinks(value);
    for (const item of menu.querySelectorAll('[data-link]')) {
        const href = hrefs[item.dataset.link];
        item.hidden = !href;
        if (href) item.setAttribute('href', href);
        else item.removeAttribute('href');
    }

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

/**
 * A call, email or link item: closes the menu, which a press on a link does not do, and leaves the
 * browser to follow the link.
 * @returns {void}
 */
export function closePropertyValueMenu() {
    document.getElementById('property-value-menu').hidePopover();
}
