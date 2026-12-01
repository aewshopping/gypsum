// The menu a front matter value pill opens in the note's HTML view: filter by the value, or copy it.
// See plans/completed/property-value-menu.md.

const { test, expect } = require('@playwright/test');
const { loadFolder, appModule } = require('../helpers');

async function setupFolder(page) {
  await page.addInitScript(() => {
    window.showDirectoryPicker = async () => {
      const makeFile = (name, content) => ({
        kind: 'file', name,
        getFile: async () => ({ name, size: content.length, lastModified: Date.now(), text: async () => content }),
      });
      return {
        kind: 'directory', name: 'root',
        values: async function* () {
          yield makeFile('meeting.md', '---\npeople: [ann, bob]\nstatus: draft\nempty: ""\nphone: "+44 (0)20 7946 0958"\nemail: ann@example.com\nsite: https://example.com/a?b=1\n---\n\n# Meeting\n\nBody text.');
          yield makeFile('other.md', '---\npeople: [carol]\n---\n\n# Other\n\nBody text.');
        },
      };
    };
  });
}

async function openMeeting(page) {
  await setupFolder(page);
  await page.goto('/');
  await loadFolder(page);
  await page.locator('.note-grid[data-file-id="meeting.md"]').click();
  await expect(page.locator('#file-content-modal')).toBeVisible();
  await expect(page.locator('.frontmatter-properties')).toBeVisible();
}

const pill = (page, value) => page.locator(`.frontmatter-prop-value .tag-pill[data-value="${value}"]`);
const menu = (page) => page.locator('#property-value-menu');

test('a press on a pill opens the menu and adds no filter', async ({ page }) => {
  await openMeeting(page);
  await pill(page, 'ann').click();

  await expect(menu(page)).toBeVisible();
  await expect(menu(page).locator('.app-menu-item:visible')).toHaveText(['filter people', 'copy']);
  expect(await page.evaluate(async () => (await import('/public/js/services/store.js')).appState.search.filters.size)).toBe(0);
});

test('the filter item adds the property filter and closes the menu', async ({ page }) => {
  await openMeeting(page);
  await pill(page, 'ann').click();
  await menu(page).getByText('filter people').click();

  await expect(menu(page)).toBeHidden();
  await expect(page.locator('#file-content-modal')).toBeVisible();
  await expect.poll(() => page.evaluate(async () => {
    const { appState } = await import('/public/js/services/store.js');
    return appState.search.matchingFiles.size;
  })).toBe(1);
});

test('copy puts the value on the clipboard, closes the menu and ticks the pill', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await openMeeting(page);
  await pill(page, 'draft').click();
  await menu(page).getByText('copy').click();

  await expect(menu(page)).toBeHidden();
  await expect(pill(page, 'draft')).toHaveAttribute('data-copied', '');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('draft');
});

test('an empty string draws no pill', async ({ page }) => {
  await openMeeting(page);
  const row = page.locator('.frontmatter-prop-name', { hasText: 'empty' });
  await expect(row).toHaveCount(1);
  await expect(page.locator('.frontmatter-prop-value .tag-pill[data-property="empty"]')).toHaveCount(0);
});

test('Escape closes the menu, leaves the note open and puts focus back on the pill', async ({ page }) => {
  await openMeeting(page);
  await pill(page, 'bob').click();
  await expect(menu(page)).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(menu(page)).toBeHidden();
  await expect(page.locator('#file-content-modal')).toBeVisible();
  await expect(pill(page, 'bob')).toBeFocused();
});

test('from the keyboard: Enter on a focused pill opens the menu with its first item focused', async ({ page }) => {
  await openMeeting(page);
  await pill(page, 'ann').focus();
  await page.keyboard.press('Enter');

  await expect(menu(page)).toBeVisible();
  await expect(menu(page).locator('.app-menu-item').first()).toBeFocused();
});

test('a press elsewhere in the note closes the menu and leaves the note open', async ({ page }) => {
  await openMeeting(page);
  await pill(page, 'ann').click();
  await expect(menu(page)).toBeVisible();

  await page.locator('#modal-content-text h1').click();
  await expect(menu(page)).toBeHidden();
  await expect(page.locator('#file-content-modal')).toBeVisible();
});

test('a press on another pill reopens the menu under that pill', async ({ page }) => {
  await openMeeting(page);
  await pill(page, 'ann').click();
  await pill(page, 'bob').click();

  await expect(menu(page)).toBeVisible();
  await expect(menu(page).locator('.app-menu-item').first()).toHaveText('filter people')
  await expect(menu(page)).toHaveAttribute('data-value', 'bob');
});

// Call, email and open link: plans/completed/property-value-menu.md §7.2.

test('what a value offers: a call, an email, a link, each only when it looks like one', async () => {
  const { valueLinks } = await appModule('services/value-links.js');

  expect(valueLinks('+44 (0)20 7946 0958')).toEqual({ tel: 'tel:+4402079460958', email: null, link: null });
  expect(valueLinks('0123 456').tel).toBe('tel:0123456');
  expect(valueLinks('12345').tel).toBeNull();
  expect(valueLinks('2026-12-01').tel).toBeNull();
  expect(valueLinks('2026-12-01T09:30').tel).toBeNull();

  // Dates in many shapes, with or without a time, are not phone numbers.
  for (const date of ['2026.12.01', '2026/12/01', '01/12/2026', '1.12.26', '01-12-2026', '12/31/2026 9:30',
    '2026-12-01T09:30:00Z', '1 Dec 2026', '1st December 2026', 'Dec 1, 2026', 'December 1st 2026']) {
    expect(valueLinks(date).tel, date).toBeNull();
  }
  // Shapes close to a date that are not one still call.
  for (const phone of ['020.7946.0958', '0123/456/789', '01.12.2026 ext 44', '2026-12-011']) {
    expect(valueLinks(phone).tel, phone).not.toBeNull();
  }
  expect(valueLinks('https://example.com/orders/123456789')).toEqual({ tel: null, email: null, link: 'https://example.com/orders/123456789' });

  // Email and links go into the href as written, never tidied.
  expect(valueLinks('ann@example.com (work)').email).toBe('mailto:ann@example.com (work)');
  expect(valueLinks('see https://example.com').link).toBe('see https://example.com');
  expect(valueLinks('www.example.com').link).toBe('https://www.example.com');
  expect(valueLinks('see www.example.com').link).toBe('see www.example.com');
  expect(valueLinks('http://example.com').link).toBe('http://example.com');
  expect(valueLinks('draft')).toEqual({ tel: null, email: null, link: null });

  // The one guard: no scheme but http(s) reaches an href.
  expect(valueLinks('javascript:alert(1) // https://x').link).toBeNull();
  expect(valueLinks('  JavaScript:alert(1) www.x').link).toBeNull();
  // Judged by the browser's own URL parser, which drops tabs and leading control characters.
  expect(valueLinks('java\tscript:alert(1)//https://x').link).toBeNull();
  expect(valueLinks('\u0001javascript:alert(1)//https://x').link).toBeNull();
  expect(valueLinks('https://example.com').link).toBe('https://example.com');
});

test('the menu shows only the items a value offers, with their hrefs', async ({ page }) => {
  await openMeeting(page);
  const items = menu(page).locator('.app-menu-item:visible');

  await pill(page, 'draft').click();
  await expect(items).toHaveText(['filter status', 'copy']);
  await page.keyboard.press('Escape');

  await pill(page, '+44 (0)20 7946 0958').click();
  await expect(items).toHaveText(['filter phone', 'copy', 'call phone number']);
  await expect(menu(page).getByText('call phone number')).toHaveAttribute('href', 'tel:+4402079460958');
  await expect(menu(page).getByText('call phone number')).toHaveAttribute('target', '_self');
  await page.keyboard.press('Escape');

  await pill(page, 'ann@example.com').click();
  await expect(items).toHaveText(['filter email', 'copy', 'send email']);
  await expect(menu(page).getByText('send email')).toHaveAttribute('href', 'mailto:ann@example.com');
});

test('open link opens the value in a new tab and closes the menu', async ({ page }) => {
  await page.route('https://example.com/**', route => route.fulfill({ body: 'ok' }));
  await openMeeting(page);
  await pill(page, 'https://example.com/a?b=1').click();

  const [tab] = await Promise.all([
    page.context().waitForEvent('page'),
    menu(page).getByText('open link').click(),
  ]);
  await tab.waitForURL('https://example.com/a?b=1');
  await expect(menu(page)).toBeHidden();
  await expect(page.locator('#file-content-modal')).toBeVisible();
});
