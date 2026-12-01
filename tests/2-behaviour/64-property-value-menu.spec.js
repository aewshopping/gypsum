// The menu a front matter value pill opens in the note's HTML view: filter by the value, or copy it.
// See plans/completed/property-value-menu.md.

const { test, expect } = require('@playwright/test');
const { loadFolder } = require('../helpers');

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
          yield makeFile('meeting.md', '---\npeople: [ann, bob]\nstatus: draft\nempty: ""\n---\n\n# Meeting\n\nBody text.');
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
  await expect(menu(page).locator('.app-menu-item')).toHaveText(['filter people: ann', 'copy']);
  expect(await page.evaluate(async () => (await import('/public/js/services/store.js')).appState.search.filters.size)).toBe(0);
});

test('the filter item adds the property filter and closes the menu', async ({ page }) => {
  await openMeeting(page);
  await pill(page, 'ann').click();
  await menu(page).getByText('filter people: ann').click();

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
  await expect(menu(page).locator('.app-menu-item').first()).toHaveText('filter people: bob');
});
