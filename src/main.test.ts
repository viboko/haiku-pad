// @vitest-environment jsdom
import {beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {CLIENT_OPTIONS, IDENTITY} from './accord.ts';
import {countSyllables} from './syllables/index.ts';

// main.ts connects the pad, the Save button and Solid Accord's client, so each is replaced with a stand-in that records
// how it's connected, made before `vi.mock` uses them. Each test plays the part of one of them, and checks what reaches
// the others. The syllable counter and work.ts are the real ones.

const {pad, saveButton, client, createPad, createSolidSaveButton, createClient} = vi.hoisted(() => {
    const pad = {
        onEdit: null as (() => void) | null,
        getHaiku: vi.fn(() => ({text: 'Ask the oak tree first\nshe may lend you her shadow\nbut never her roots'})),
        showHaiku: vi.fn(),
        show: vi.fn()
    };

    const saveButton = {
        show: vi.fn(),
        showUnsaved: vi.fn(),
        onSave: null as (() => Promise<void>) | null,
        onConnect: null as ((webId: string) => Promise<void>) | null,
        onDisconnect: null as (() => Promise<void>) | null
    };

    const client = {
        onStateChange: null as ((state: unknown) => void) | null,
        save: vi.fn(async (_work: {title: string; data: Blob}) => {}),
        connectPod: vi.fn(async (_webId: string, _work: {title: string; data: Blob} | null) => {}),
        disconnectPod: vi.fn(async () => {}),
        resumeSession: vi.fn(async (_show: (work: {title: string; data: Blob} | null) => Promise<void>) => {})
    };

    const createPad = vi.fn(() => pad);
    const createSolidSaveButton = vi.fn(() => saveButton);
    const createClient = vi.fn(() => client);

    return {pad, saveButton, client, createPad, createSolidSaveButton, createClient};
});

vi.mock('./ui/pad.ts', () => ({createPad}));
vi.mock('@viboko/solid-save-button', () => ({createSolidSaveButton}));
vi.mock('@viboko/solid-accord-browser', () => ({createClient}));

/** The work's title and text, since each call to `toWork` makes a new Blob. */
const contentOf = async (work: {title: string; data: Blob} | null) => work && {title: work.title, text: await work.data.text()};

const SAVED = {title: 'Ask the oak tree first', text: 'Ask the oak tree first\nshe may lend you her shadow\nbut never her roots'};

/** What main.ts called as the page loaded, kept since some tests clear the stand-ins' calls. */
let startup: {createPad: unknown[][]; createSolidSaveButton: unknown[][]; createClient: unknown[][]};
let showSaved: (work: {title: string; data: Blob} | null) => Promise<void>;

beforeAll(async () => {
    document.body.innerHTML = '<div id="save-button"></div>';
    await import('./main.ts');
    startup = {
        createPad: [...createPad.mock.calls],
        createSolidSaveButton: [...createSolidSaveButton.mock.calls],
        createClient: [...createClient.mock.calls]
    };
    showSaved = client.resumeSession.mock.calls[0][0];
});

beforeEach(() => {
    vi.clearAllMocks();
});

describe('main', () => {
    it('makes the pad with the syllable counter, and the Save button in its place on the page', () => {
        expect(startup.createPad).toEqual([[countSyllables]]);
        expect(startup.createSolidSaveButton).toEqual([[document.getElementById('save-button')]]);
    });

    it('sets up Solid Accord\'s client with the app\'s identity and options', () => {
        expect(startup.createClient).toEqual([[IDENTITY, CLIENT_OPTIONS]]);
    });

    it('shows both the Save button and the pad where the haiku is, each time that changes', () => {
        const state = {pod: {status: 'connected'}, work: {status: 'saved', kept: true}};
        client.onStateChange!(state);
        expect(saveButton.show).toHaveBeenCalledWith(state);
        expect(pad.show).toHaveBeenCalledWith(state);
    });

    it('shows the haiku as unsaved once it\'s edited', () => {
        expect(pad.onEdit).toBe(saveButton.showUnsaved);
    });

    it('saves the haiku as it is now, titled with its first line', async () => {
        await saveButton.onSave!();
        expect(await contentOf(client.save.mock.calls[0][0])).toEqual(SAVED);
    });

    it('connects a Pod with the haiku as it is now, so it\'s saved there', async () => {
        await saveButton.onConnect!('https://alice.example/profile/card#me');
        const [webId, work] = client.connectPod.mock.calls[0];
        expect(webId).toBe('https://alice.example/profile/card#me');
        expect(await contentOf(work)).toEqual(SAVED);
    });

    it('connects a Pod with no haiku when the pad is empty', async () => {
        pad.getHaiku.mockReturnValueOnce({text: ' \n\n '});
        await saveButton.onConnect!('https://alice.example/profile/card#me');
        expect(client.connectPod).toHaveBeenCalledWith('https://alice.example/profile/card#me', null);
    });

    it('disconnects the Pod from the Save button', () => {
        expect(saveButton.onDisconnect).toBe(client.disconnectPod);
    });

    it('puts back the haiku saved last when the page loads, or nothing when there\'s none', async () => {
        await showSaved({title: 'Spring', data: new Blob(['Spring rain\n...'], {type: 'text/plain'})});
        await showSaved(null);
        expect(pad.showHaiku.mock.calls).toEqual([[{text: 'Spring rain\n...'}], [null]]);
    });
});
