import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import {expect, test, type Page} from '@playwright/test';
import {checkWorkDescription} from '@viboko/solid-accord-vocabulary/check';
import {APP_URL, CSS_DATA, CSS_URL} from '../lib/env';
import {POD_NAME, WEB_ID, authorise, signUpAndCreatePod} from '../lib/solid-server';

const CONTAINER = 'haiku-pad';

/**
 * Reads a file the Pod holds, such as `<uuid>/content.txt` in the app's container, straight from the server's storage
 * on disk. The file backend may add a suffix recording the file's media type, so this matches on the name's start.
 */
const readFromPod = async (filePath: string) => {
    const dir = path.join(CSS_DATA, POD_NAME, CONTAINER, path.dirname(filePath));
    const fileName = path.basename(filePath);
    const stored = (await readdir(dir)).find(name => name === fileName || name.startsWith(`${fileName}$`));
    if (!stored) throw new Error(`readFromPod: no ${fileName} in ${dir}`);
    return readFile(path.join(dir, stored), 'utf8');
};

/** The works in the Pod: the containers in the app's container, each named by the UUID Solid Accord gave it. */
const worksInPod = async () => {
    try {
        return (await readdir(path.join(CSS_DATA, POD_NAME, CONTAINER), {withFileTypes: true}))
            .filter(entry => entry.isDirectory()).map(entry => entry.name);
    } catch {
        return [];
    }
};

/** The line under the Save button that says where saves go, and how the last one went. */
const saveStatus = (page: Page) => page.locator('#save-button .ssb-status');

/**
 * Waits for the status to say the haiku is in the Pod, and gives back the UUID of the work it was saved as: the one
 * work that wasn't in the Pod before, or with none new, the one that was.
 */
const expectSavedToPod = async (page: Page, before: string[]) => {
    await expect(saveStatus(page)).toHaveText('Saved to your Pod.', {timeout: 30000});
    const works = await worksInPod();
    const added = works.filter(work => !before.includes(work));
    expect(added.length <= 1 && (added.length === 1 || works.length === 1)).toBe(true);
    return added[0] ?? works[0];
};

/** The haiku field has an input for each line, so a haiku is filled and read a line at a time. */
const haikuLine = (page: Page, index: number) =>
    page.getByRole('group', {name: 'Haiku'}).getByRole('textbox', {name: `Line ${index + 1}`});

/**
 * Types a haiku as a person would, since a line only exists once Return makes it. Whatever was there is deleted first,
 * with Backspace from the end, which joins each line onto the one above as it empties.
 */
const fillHaiku = async (page: Page, haiku: string) => {
    const lines = page.getByRole('group', {name: 'Haiku'}).getByRole('textbox');
    const existing = (await lines.evaluateAll(inputs => inputs.map(input => (input as HTMLInputElement).value)))
        .join('\n');
    await lines.last().click();
    await page.keyboard.press('End');
    for (let i = 0; i < existing.length; i++) await page.keyboard.press('Backspace');
    await page.keyboard.type(haiku.replaceAll('\n', '\r'));
};

const expectHaiku = async (page: Page, haiku: string) => {
    for (const [i, line] of haiku.split('\n').entries()) await expect(haikuLine(page, i)).toHaveValue(line);
};

const FIRST_HAIKU = 'Ask the oak tree first\nshe may lend you her shadow\nbut never her roots';
const SECOND_HAIKU = 'Moss keeps your footprint\nonly until the next rain\nthen it forgets you';

test('saves a haiku in the browser, then to a Solid Pod once one is connected, and starts again on disconnecting', async ({
    page
}) => {
    const leavePrompts: string[] = [];
    page.on('dialog', dialog => {
        if (dialog.type() === 'beforeunload') leavePrompts.push(page.url());
        void dialog.accept();
    });
    // Save's name says its state, so it's Save or Saved.
    const save = () => page.getByRole('button', {name: /^Saved?$/}).click();
    const toBrowser = page.getByRole('button', {name: 'Saves stay in this browser.'});
    const toPod = page.getByRole('button', {name: 'Saves go to your Pod.'});
    const connect = async (webId: string) => {
        await toBrowser.click();
        await page.getByRole('dialog', {name: 'Saving in this browser only'})
            .getByRole('button', {name: 'Connect my Pod'}).click();
        const panel = page.getByRole('dialog', {name: 'Connect my Pod'});
        await panel.getByLabel('Your WebID').fill(webId);
        await panel.getByRole('button', {name: 'Next'}).click();
        return panel;
    };
    let firstWork = '';

    await test.step('sign up and create a Pod', async () => {
        await signUpAndCreatePod(page);
    });

    await test.step('with no Pod, a save keeps the haiku in the browser, and it is back after a reload', async () => {
        await page.goto(APP_URL);
        await expect(toBrowser).toBeVisible();
        await fillHaiku(page, FIRST_HAIKU);
        await save();
        await expect(saveStatus(page)).toHaveText('Saved in this browser.');

        await page.reload();
        await expectHaiku(page, FIRST_HAIKU);
    });

    await test.step('connecting a Pod logs in, shows it connecting, then saves the haiku to it, with the haiku back at once', async () => {
        // Finishing the login waits, to see the Pod shown connecting until it has, and the write to the Pod waits, to
        // see the haiku is back on the pad before it's done.
        let finishLogin!: () => void;
        const loginHeld = new Promise<void>(resolve => {
            finishLogin = resolve;
        });
        const tokenRequests = (url: URL) => url.href === `${CSS_URL}/.oidc/token`;
        await page.route(tokenRequests, async route => {
            await loginHeld;
            await route.continue();
        });
        let writeToPod!: () => void;
        const writeHeld = new Promise<void>(resolve => {
            writeToPod = resolve;
        });
        const podWrites = (url: URL) => url.href.startsWith(`${CSS_URL}/`) && url.pathname.includes('/haiku-pad/');
        await page.route(podWrites, async route => {
            if (route.request().method() === 'PUT') await writeHeld;
            await route.continue();
        });

        await connect(WEB_ID);
        await authorise(page);
        await page.waitForURL(url => url.href.startsWith(APP_URL));
        expect(leavePrompts, 'leaving to log in asked whether to leave').toEqual([]);
        const podHalfSpins = page.locator('#save-button [data-action="toggle"] .ssb-icon--spin');
        await expect(saveStatus(page)).toHaveText('Connecting your Pod…');
        await expect(podHalfSpins).toBeVisible();
        await expectHaiku(page, FIRST_HAIKU);
        finishLogin();

        await expect(saveStatus(page)).toHaveText('Saving to your Pod…');
        await expect(podHalfSpins).toHaveCount(0);
        writeToPod();

        firstWork = await expectSavedToPod(page, []);
        await page.unroute(podWrites);
        await page.unroute(tokenRequests);
        await expect(toPod).toBeVisible();
        await toPod.click();
        await expect(page.getByRole('dialog', {name: 'Saving to your Pod'}))
            .toContainText(new URL(WEB_ID).host);
        await toPod.click();
        expect(await readFromPod(`${firstWork}/content.txt`)).toBe(FIRST_HAIKU);
        const description = await readFromPod(`${firstWork}/meta.ttl`);
        expect(description).toContain('schema:name "Ask the oak tree first"');
        // It's a haiku, so other apps can find it: a poem, in the genre haiku, in Wikidata's terms
        expect(description).toContain('schema:additionalType <http://www.wikidata.org/entity/Q5185279>');
        expect(description).toContain('schema:genre <http://www.wikidata.org/entity/Q37707>');
        // And it says everything any app needs to list it, in the shape Solid Accord's works meet
        const workUrl = `${CSS_URL}/${POD_NAME}/${CONTAINER}/${firstWork}/`;
        expect(await checkWorkDescription(description, workUrl)).toEqual({conforms: true, problems: []});
    });

    await test.step('a later save replaces the same work in the Pod, without logging in again', async () => {
        await fillHaiku(page, SECOND_HAIKU);
        await save();

        expect(await expectSavedToPod(page, [firstWork])).toBe(firstWork);
        expect(page.url().startsWith(APP_URL)).toBe(true);
        expect(await readFromPod(`${firstWork}/content.txt`)).toBe(SECOND_HAIKU);
        expect(await readFromPod(`${firstWork}/meta.ttl`)).toContain('schema:name "Moss keeps your footprint"');
    });

    await test.step('after a reload, the haiku shows as saved to the Pod from the first frame, with nothing else first', async () => {
        // Each frame the page paints with the form showing, what Save and where saves go say, whenever that changes.
        await page.addInitScript(() => {
            const shown: string[] = [];
            (window as unknown as {shownSaveStates: string[]}).shownSaveStates = shown;
            const record = () => {
                const showing = document.querySelector('.pad:not(.pad--loading)');
                const labels = [...document.querySelectorAll('#save-button button[aria-label]')]
                    .map(button => button.getAttribute('aria-label')).join(' | ');
                if (showing && labels && labels !== shown.at(-1)) shown.push(labels);
                requestAnimationFrame(record);
            };
            requestAnimationFrame(record);
        });
        await page.reload();
        await expect(page.getByRole('button', {name: 'Saved'})).toBeVisible();
        await expect(toPod).toBeVisible();
        await expectHaiku(page, SECOND_HAIKU);

        const shown = await page.evaluate(() => (window as unknown as {shownSaveStates: string[]}).shownSaveStates);
        expect(shown).toHaveLength(1);
        expect(shown[0]).toMatch(/^Saved \| Saves go to your Pod\./);
    });

    await test.step('disconnecting goes back to saving in the browser, with the haiku gone from the pad', async () => {
        await toPod.click();
        const podPanel = page.getByRole('dialog', {name: 'Saving to your Pod'});
        await podPanel.getByRole('button', {name: 'More'}).click();
        await podPanel.getByRole('menuitem', {name: 'Disconnect this Pod'}).click();
        await expect(toBrowser).toBeVisible();
        await expect(page.getByRole('dialog', {name: 'Saving in this browser only'})).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(haikuLine(page, 0)).toHaveValue('');
        await page.reload();
        await expect(haikuLine(page, 0)).toHaveValue('');
    });

    // With no Save before connecting: connecting saves the haiku itself, as a new work.
    await test.step("a WebID that can't be used is offered again to correct, then the haiku is saved as a new work", async () => {
        await fillHaiku(page, FIRST_HAIKU);
        // As when the Solid server has been wiped: the server answers 401 for a profile that isn't there.
        const goneWebId = `${CSS_URL}/gone/profile/card#me`;
        const panel = await connect(goneWebId);
        await expect(panel).toContainText('There’s no profile at that WebID that can be read.');
        await expect(panel.getByLabel('Your WebID')).toHaveValue(goneWebId);
        await panel.getByLabel('Your WebID').fill(WEB_ID);
        await panel.getByRole('button', {name: 'Next'}).click();

        await authorise(page);
        await page.waitForURL(url => url.href.startsWith(APP_URL));
        const secondWork = await expectSavedToPod(page, [firstWork]);
        expect(secondWork).not.toBe(firstWork);
        expect(await readFromPod(`${secondWork}/content.txt`)).toBe(FIRST_HAIKU);
        expect(await readFromPod(`${firstWork}/content.txt`)).toBe(SECOND_HAIKU);
    });
});
