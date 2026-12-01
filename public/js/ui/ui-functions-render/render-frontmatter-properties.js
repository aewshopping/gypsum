import { parseYaml } from '../../services/file-parsing/yaml-parse.js';
import { escapeHtml } from './escape-html.js';

/**
 * Renders a single value as a tag-style pill: a button that opens the value's menu — filter by it,
 * or copy it (property-value-menu.js). See plans/completed/property-value-menu.md.
 * @param {string} property - The property name the value belongs to.
 * @param {*} rawValue - The individual value to render (already scalar — not an array).
 * @returns {string} The HTML string for the pill.
 */
function renderPill(property, rawValue) {
    const valueText = escapeHtml(String(rawValue));
    const propertyText = escapeHtml(property);
    return `<button type="button" class="tag tag-pill" data-action="property-value-menu" aria-haspopup="menu" data-property="${propertyText}" data-value="${valueText}" data-prop="${propertyText}" data-tip="property actions">${valueText}</button>`;
}

/**
 * Renders the HTML for a single property value, based on its type.
 * All values are rendered as tag-style pills — one pill per array item, or a single pill for a
 * scalar value. null and '' are rendered as blank: a pill with no text is too small to press, and
 * there is nothing in it to filter by or copy.
 * @param {string} property - The property name the value belongs to.
 * @param {*} value - The property value, as produced by parseYaml.
 * @returns {string} The HTML string for the value cell.
 */
function renderPropertyValue(property, value) {
    if (Array.isArray(value)) {
        return value.map(item => renderPill(property, item)).join('');
    }
    if (value === null || value === '') {
        return '';
    }
    if (typeof value === 'object') {
        return renderPill(property, JSON.stringify(value));
    }
    return renderPill(property, value);
}

/**
 * Renders the YAML front-matter of a file's raw text as a "Properties" panel: a heading
 * followed by a two-column grid of property name / property value pairs.
 * @param {string} text - Raw file content.
 * @param {{start: number, end: number} | null} [indices] - Pre-computed block position, for
 *   callers that already have it. Defaults to finding it; pass null to say there is none.
 * @returns {string} The HTML string for the properties panel, or '' if there is no front matter.
 */
export function renderFrontmatterProperties(text, indices) {
    const properties = parseYaml(text, [], null, indices);
    const entries = Object.entries(properties);

    if (entries.length === 0) {
        return '';
    }

    const rowsHtml = entries.map(([name, value]) =>
        `<div class="frontmatter-prop-name">${escapeHtml(name)}</div><div class="frontmatter-prop-value">${renderPropertyValue(name, value)}</div>`
    ).join('');

    return `<div class="frontmatter-properties"><div class="frontmatter-properties-grid">${rowsHtml}</div></div>`;
}
