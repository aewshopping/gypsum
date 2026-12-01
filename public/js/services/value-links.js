/**
 * @file What a front matter value offers beyond filter and copy: a call, an email, a link — each
 * only when the value looks like one. See plans/completed/property-value-menu.md §7.2.
 *
 * Detection is deliberately loose: an item offered for a value that is not really a phone number
 * costs nothing, since nobody has to press it. Email and links go into the href as the note writes
 * them — the value is the user's — with one exception: a value starting `www.` is given `https://`,
 * since without a scheme the browser reads it as a path inside the app.
 */

const MIN_PHONE_DIGITS = 6;

// Dates are among the commonest values and every one has eight digits: 2026-12-01, with or without a
// time after it, is not offered as a phone number.
const DATE_SHAPE = /^\d{4}-\d{2}-\d{2}([T ].*)?$/;

// A value starting with any scheme but http(s) offers no link: `javascript:… https://` would otherwise
// run in the app's page when pressed. tel: and mailto: need no such check — their scheme is ours.
const OTHER_SCHEME = /^(?!https?:)[a-z][a-z0-9+.-]*:/i;

/**
 * The hrefs a value offers, each null when the value does not look like one.
 * @param {string} value - A single value, as drawn on its pill.
 * @returns {{tel: string|null, email: string|null, link: string|null}}
 */
export function valueLinks(value) {
    const isLink = /https?:\/\/|www\./i.test(value) && !OTHER_SCHEME.test(value.trim());
    // A link is never also a phone number: an id or a date in a URL easily makes six digits.
    const digits = value.replace(/\D/g, '');
    const isPhone = !isLink && digits.length >= MIN_PHONE_DIGITS && !DATE_SHAPE.test(value.trim());

    return {
        tel: isPhone ? `tel:${value.trim().startsWith('+') ? '+' : ''}${digits}` : null,
        email: value.includes('@') ? `mailto:${value}` : null,
        link: isLink ? (/^www\./i.test(value) ? `https://${value}` : value) : null,
    };
}
