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

// Dates are among the commonest values, and most have six or eight digits, so a value shaped like one
// is not offered as a phone number — with or without a time after it. Numeric dates in either order,
// separated by -, / or . (the same one twice): 2026-12-01, 2026.12.01, 01/12/2026, 1.12.26. And with a
// month name: 1 Dec 2026, 1st December 2026, Dec 1, 2026. Loose on purpose: a phone number written in
// one of these shapes loses its call item, which is the cheaper mistake.
const MONTH = '(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?';
const DAY = '\\d{1,2}(st|nd|rd|th)?';
const DATE_SHAPES = [
    /^\d{4}([-/.])\d{1,2}\1\d{1,2}/,
    /^\d{1,2}([-/.])\d{1,2}\1(\d{4}|\d{2})(?!\d)/,
    new RegExp(`^${DAY} ${MONTH},? \\d{4}`, 'i'),
    new RegExp(`^${MONTH} ${DAY},? \\d{4}`, 'i'),
];
// What may follow a date for it still to be one: nothing, or a time.
const AFTER_DATE = /^([T ,]+\d{1,2}[:.]\d{2}.*)?$/i;

/**
 * Whether a value is a date, in one of the shapes above, optionally followed by a time.
 * @param {string} value
 * @returns {boolean}
 */
function isDate(value) {
    for (const shape of DATE_SHAPES) {
        const match = value.match(shape);
        if (match && AFTER_DATE.test(value.slice(match[0].length))) return true;
    }
    return false;
}

/**
 * Whether a value is a web link: it mentions one, and the browser's own URL parser reads the href as
 * http or https. Asking the parser rather than matching text means a value is judged as the browser
 * will judge it when the link is pressed — tabs and stray control characters included. A value with
 * no scheme of its own (`see https://…`) is read against an https base, so it stays offered as written.
 * @param {string} value
 * @param {string} href - What the link would carry.
 * @returns {boolean}
 */
function isWebLink(value, href) {
    if (!/https?:\/\/|www\./i.test(value)) return false;
    try {
        return ['http:', 'https:'].includes(new URL(href, 'https://x/').protocol);
    } catch {
        return false;
    }
}

/**
 * The hrefs a value offers, each null when the value does not look like one.
 * @param {string} value - A single value, as drawn on its pill.
 * @returns {{tel: string|null, email: string|null, link: string|null}}
 */
export function valueLinks(value) {
    const trimmed = value.trim();
    const href = /^www\./i.test(trimmed) ? `https://${trimmed}` : value;
    const isLink = isWebLink(value, href);
    // A link is never also a phone number: an id or a date in a URL easily makes six digits.
    const digits = value.replace(/\D/g, '');
    const isPhone = !isLink && digits.length >= MIN_PHONE_DIGITS && !isDate(trimmed);

    return {
        tel: isPhone ? `tel:${trimmed.startsWith('+') ? '+' : ''}${digits}` : null,
        email: value.includes('@') ? `mailto:${value}` : null,
        link: isLink ? href : null,
    };
}
