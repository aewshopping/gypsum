import { addFilterThenFindMatches } from "../ui-functions-search/a-search-orchestrator.js";
import { parseSearchString } from "../ui-functions-search/a-search-parse-string.js";

/**
 * Adds a search filter for the property:value pair the element carries — the same syntax and
 * pathway the search box uses. The load message's issue nudges press it directly; the property value
 * menu's filter item goes through handlePropertyValueFilter below.
 * @param {Event} evt - The click event.
 * @param {HTMLElement} target - The clicked element, carrying data-property and data-value.
 * @returns {Promise<void>}
 */
export async function handlePropertyFilterClick(evt, target) {
    const property = target.dataset.property;
    const value = target.dataset.value;

    if (!property || !value) {
        console.error("Clicked element does not have data-property/data-value.");
        return;
    }

    const searchObject = parseSearchString(value, property);
    await addFilterThenFindMatches(searchObject);
}

/**
 * The property value menu's filter item: filters by the value the menu was opened on, and closes the
 * menu. Does not touch the open file-content modal; the file list re-renders underneath it.
 * @returns {Promise<void>}
 */
export async function handlePropertyValueFilter() {
    const menu = document.getElementById('property-value-menu');
    menu.hidePopover();
    await handlePropertyFilterClick(null, menu);
}
