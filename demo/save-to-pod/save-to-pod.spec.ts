import path from 'node:path';
import {expect, test, type Page} from '@playwright/test';
import {APP_URL} from '../../e2e/lib/env';
import {showCard} from '../cards';
import {CSS_URL, outputDir} from '../env';
import {Narrator} from '../narrator';
import {captions} from './captions.ts';

/** This demo's folder in demo/, which names what it makes in demo/output/. */
const DEMO = path.basename(import.meta.dirname);
const OUTPUT_DIR = outputDir(DEMO);
const SUBTITLE = 'Saving a haiku to a Solid Pod';

// Test-only credentials for the demo's throwaway Solid server, which is wiped on every run.
const EMAIL = 'demo@example.com';
const PASSWORD = 'demo-password';
const POD_NAME = 'my-pod';
const WEB_ID = `${CSS_URL}/${POD_NAME}/profile/card#me`;

const FILE_MANAGER_URL = 'https://filemanager.solid-experiments.org/login';

/** The demo's haiku, written for it. Its first line is its title. */
const HAIKU = 'A haiku of mine\nsaved in a pod of my own\nno one else\'s shelf';
const TITLE = 'A haiku of mine';

const VIDEO_SIZE = {width: 1280, height: 800};

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** Waits for a Solid login to reach the server's consent page, where the logged-in context lands. */
const waitForConsentPage = async (page: Page) => {
    await page.waitForURL(url => url.origin === CSS_URL);
    await page.waitForLoadState('networkidle');
};

const authorise = (page: Page) => page.getByRole('button', {name: 'Authorize'}).click();

test('save a haiku to a Solid Pod and find it in a Solid app', async ({browser}, testInfo) => {
    const context = await browser.newContext({
        viewport: VIDEO_SIZE,
        recordVideo: {dir: testInfo.outputPath('video'), size: VIDEO_SIZE}
    });
    // The file manager is a public site; Chrome only lets it call the local Solid server once this is granted.
    await context.grantPermissions(['local-network-access'], {origin: new URL(FILE_MANAGER_URL).origin});
    const page = await context.newPage();
    const narrator = await Narrator.create(DEMO, captions);

    // The splash screen, which is also the video's poster image.
    await showCard(page, 'title', SUBTITLE);
    await narrator.say('intro');
    await page.screenshot({path: path.join(OUTPUT_DIR, `${DEMO}-poster.png`)});
    await narrator.finish();
    await pause(1000);

    // 1. Create an account and a Pod on the local Community Solid Server.
    await page.goto(`${CSS_URL}/.account/`);
    await page.waitForLoadState('networkidle');
    await narrator.say('signUp');
    await pause(1500);
    await page.getByRole('link', {name: 'Sign up'}).click();
    await page.waitForURL(/register/);
    await page.waitForLoadState('networkidle');
    await page.locator('#email').pressSequentially(EMAIL, {delay: 40});
    await page.locator('#password').pressSequentially(PASSWORD, {delay: 40});
    await page.locator('#confirmPassword').pressSequentially(PASSWORD, {delay: 40});
    await pause(500);
    await page.getByRole('button', {name: 'Register'}).click();
    await page.waitForURL(/\/\.account\/account\/[^/]+\/$/);
    await page.waitForLoadState('networkidle');

    await narrator.say('createPod');
    await pause(1000);
    await page.locator('#createPod').click();
    await page.waitForURL(/\/pod\/$/);
    await page.waitForLoadState('networkidle');
    await page.locator('#name').pressSequentially(POD_NAME, {delay: 60});
    await pause(500);
    await page.getByRole('button', {name: 'Create pod'}).click();
    await expect(page.locator('#response-webId')).toHaveText(WEB_ID);
    await narrator.say('webId');
    await narrator.finish();
    await pause(1000);

    // 2. Write a haiku, a line at a time, with the syllables counted as it's typed.
    await page.goto(APP_URL);
    const haikuLines = page.getByRole('group', {name: 'Haiku'});
    await expect(haikuLines).toBeVisible();
    await narrator.say('pad');
    await narrator.say('write');
    await pause(1000);
    await haikuLines.getByRole('textbox', {name: 'Line 1'}).click();
    // Return starts the next line.
    await page.keyboard.type(HAIKU.replaceAll('\n', '\r'), {delay: 90});
    await expect(page.locator('.haiku-lines__total')).toHaveText('17');
    await narrator.finish();
    await pause(1500);

    // 3. Connect the Pod. Connecting asks for the WebID, logs in through the Solid server, and saves the haiku to it.
    await narrator.say('save');
    await page.getByRole('button', {name: 'Saves stay in this browser.'}).click();
    await narrator.finish();
    await pause(500);
    await page.getByRole('dialog', {name: 'Saving in this browser only'})
        .getByRole('button', {name: 'Connect my Pod'}).click();
    const connectPanel = page.getByRole('dialog', {name: 'Connect my Pod'});
    const webIdInput = connectPanel.getByLabel('Your WebID');
    await expect(webIdInput).toBeVisible();
    await narrator.say('enterWebId');
    await webIdInput.pressSequentially(WEB_ID, {delay: 30});
    await narrator.finish();
    await connectPanel.getByRole('button', {name: 'Next'}).click();

    await waitForConsentPage(page);
    await narrator.say('authoriseApp');
    await narrator.finish();
    // A moment to think, before answering the question.
    await pause(300);
    await narrator.say('authoriseAnswer');
    await narrator.finish();
    await authorise(page);

    await page.waitForURL(url => url.href.startsWith(APP_URL));
    // The status is for screen readers; on screen, the button says Saved, with the Pod's icon beside it.
    await expect(page.locator('#save-button .ssb-status')).toHaveText('Saved to your Pod.', {timeout: 30000});
    await expect(page.getByRole('button', {name: 'Saves go to your Pod.'})).toBeVisible();
    await expect(haikuLines.getByRole('textbox', {name: 'Line 1'})).toHaveValue(TITLE);
    await narrator.say('saved');
    await narrator.finish();
    await pause(1500);

    // 4. Find the haiku from a different Solid app. The line starts before the file manager loads, which takes a few
    // seconds, so the narration doesn't fall silent long enough to seem like the end of the video.
    await narrator.say('fileManager');
    await page.goto(FILE_MANAGER_URL);
    await page.waitForLoadState('networkidle');
    await page.getByRole('combobox').pressSequentially(CSS_URL, {delay: 50});
    await narrator.finish();
    await page.getByRole('button', {name: 'Continue to sign in'}).click();

    await waitForConsentPage(page);
    await narrator.say('authoriseFileManager');
    await narrator.finish();
    await authorise(page);

    await page.waitForURL(url => url.origin === new URL(FILE_MANAGER_URL).origin && !url.pathname.startsWith('/login'));
    const fileList = page.locator('main main main');
    await narrator.say('openPod');
    await narrator.finish();
    await page.getByRole('button', {name: `Folder: ${CSS_URL}/${POD_NAME}/`}).dblclick();
    await narrator.say('openContainer');
    await narrator.finish();
    await fileList.getByRole('button', {name: 'Folder: haiku-pad'}).dblclick();
    // Each haiku has a container of its own, named by Solid Accord, which is the only thing in haiku-pad/.
    await narrator.say('openWork');
    await narrator.finish();
    await fileList.getByRole('button', {name: /^Folder: /}).dblclick();
    await expect(fileList.getByRole('button', {name: 'File: meta.ttl'})).toBeVisible();

    // 5. Open the haiku, which the file manager shows as it is, then the file that describes it.
    const preview = page.getByRole('dialog', {name: 'Preview'});
    await fileList.getByRole('button', {name: 'File: content.txt'}).dblclick();
    await expect(preview).toContainText('no one else\'s shelf');
    await narrator.say('openHaiku');
    await narrator.finish();
    await pause(1500);
    await page.keyboard.press('Escape');
    await expect(preview).toBeHidden();

    await fileList.getByRole('button', {name: 'File: meta.ttl'}).dblclick();
    await expect(preview).toContainText(TITLE);
    await narrator.say('openMeta');
    await narrator.finish();
    await pause(1500);
    await page.keyboard.press('Escape');

    await narrator.say('closing');
    await narrator.finish();
    await pause(1000);

    // The end card.
    await showCard(page, 'end', SUBTITLE);
    await pause(5000);

    await narrator.saveTimeline();
    await context.close();
    await page.video()!.saveAs(path.join(OUTPUT_DIR, `${DEMO}.webm`));
});
