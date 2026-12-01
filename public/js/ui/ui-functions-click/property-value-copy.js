import { propertyValueMenuPill } from './property-value-menu.js';

const TICK_MS = 1500; // how long the pill shows its tick — the flowchart code button's, so both copies agree

/**
 * The property value menu's copy item: puts the menu's value on the clipboard, closes the menu, and
 * ticks the pill for a moment.
 *
 * Through the browser's copy event rather than navigator.clipboard, as the table's copy is: the async
 * API needs a secure context, and the app may be opened from file://. The choosing click or Enter is
 * the user activation execCommand('copy') needs.
 *
 * handleRangeCopy is the document's other copy listener, added at start-up, so it runs first: with
 * focus in the modal it reads this as someone else's copy, takes the table's copy outline off — which
 * it should, since the clipboard no longer holds those cells — and returns without setting anything.
 * This listener, added later, then has the last word. Do not stop the event's propagation.
 * @returns {void}
 */
export function handlePropertyValueCopy() {
    const menu = document.getElementById('property-value-menu');
    const value = menu.dataset.value;

    const onCopy = (evt) => {
        evt.clipboardData.setData('text/plain', value);
        evt.preventDefault();
    };
    document.addEventListener('copy', onCopy);
    try {
        document.execCommand('copy');
    } finally {
        document.removeEventListener('copy', onCopy);
    }

    menu.hidePopover();

    const pill = propertyValueMenuPill();
    pill.setAttribute('data-copied', '');
    setTimeout(() => pill.removeAttribute('data-copied'), TICK_MS);
}
