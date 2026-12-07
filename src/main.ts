/**
 * Haiku Pad: a haiku and a Save button that saves it in the browser and to the user's Solid Pod.
 *
 * The pad (`ui/`) and the Save button (`@viboko/solid-save-button`) know nothing about Solid Accord, and its client,
 * `@viboko/solid-accord-browser`, set up in `accord.ts`, knows nothing about either. None imports another, and this
 * file connects them. Where their types have the same shape, such as the client's state, which the Save button and the
 * pad are shown, TypeScript checks they match here. Where they differ, `work.ts` turns a haiku into the client's work
 * and back.
 *
 * Adding Solid Accord to an existing app looks the same: its client, a button, and a few lines to plug them in. The
 * syllable counter (`syllables/`) is plugged in the same way.
 */

import {createClient} from '@viboko/solid-accord-browser';
import {createSolidSaveButton} from '@viboko/solid-save-button';
import {IDENTITY, CLIENT_OPTIONS} from './accord.ts';
import {createPad} from './ui/pad.ts';
import {countSyllables} from './syllables/index.ts';
import {isEmpty, toHaiku, toWork} from './work.ts';

const pad = createPad(countSyllables);
const saveButton = createSolidSaveButton(document.querySelector<HTMLElement>('#save-button')!);
const client = createClient(IDENTITY, CLIENT_OPTIONS);

// The button and the pad are shown whether a Pod is connected and where the haiku is, each time either changes: the
// button shows it, and the pad learns when the haiku is kept, so leaving the page is safe, or forgotten with the Pod.
client.onStateChange = state => {
    saveButton.show(state);
    pad.show(state);
};
pad.onEdit = saveButton.showUnsaved;
// Save saves in the browser, and to the Pod once one is connected.
saveButton.onSave = () => client.save(toWork(pad.getHaiku()));
// The haiku is kept whether or not it's changed, since the browser may not have it: after disconnecting, the client has
// forgotten it, and the Pod being connected gets it only from what's kept there. An empty pad is no haiku at all.
saveButton.onConnect = webId => {
    const haiku = pad.getHaiku();
    return client.connectPod(webId, isEmpty(haiku) ? null : toWork(haiku));
};
saveButton.onDisconnect = client.disconnectPod;

// On every page load: put back the haiku saved last, then finish connecting a Pod if the page left to, which writes
// the haiku there.
void client.resumeSession(async work => pad.showHaiku(await toHaiku(work)));
