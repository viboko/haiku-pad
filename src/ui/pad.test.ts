// @vitest-environment jsdom
import {readFileSync} from 'node:fs';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {createPad, type Haiku, type Pad, type SyllableCounter} from './pad.ts';

/** The real page, so the tests use the same form as the app. Vitest runs from the repo's root. */
const PAGE_BODY = readFileSync('index.html', 'utf8')
    .match(/<body>([\s\S]*)<\/body>/)![1];

/** Every word has one syllable: the pad only passes the counter on, and the haiku field's tests cover counting. */
const countSyllables: SyllableCounter = line =>
    [...line.matchAll(/\w+/g)].map(({0: word, index}) => ({word, index, syllables: {min: 1, max: 1}}));

const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const lines = () => [...document.querySelectorAll<HTMLTextAreaElement>('#haiku-text textarea')];

let pad: Pad;

const fillIn = () => {
    lines()[0].value = 'old pond';
    lines()[0].dispatchEvent(new Event('input', {bubbles: true}));
};

/** Whether leaving the page now would ask first. */
const wouldWarnOnLeaving = () => {
    const event = new Event('beforeunload', {cancelable: true});
    window.dispatchEvent(event);
    return event.defaultPrevented;
};

// Each test builds a new pad, and the window outlives it, so the listeners a pad adds to the window are taken off
// after each test: otherwise an earlier pad with unsaved changes would still warn about leaving.
const windowListeners: Parameters<typeof window.addEventListener>[] = [];
const addWindowListener = window.addEventListener.bind(window);
window.addEventListener = (...args: Parameters<typeof window.addEventListener>) => {
    windowListeners.push(args);
    addWindowListener(...args);
};
afterEach(() => {
    for (const args of windowListeners.splice(0)) window.removeEventListener(...args);
});

beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = PAGE_BODY;
    pad = createPad(countSyllables);
});

describe('the haiku', () => {
    it('gives back the haiku in the form', () => {
        fillIn();
        expect(pad.getHaiku()).toEqual<Haiku>({text: 'old pond'});
    });

    it('says when the haiku is edited, but not when the checkbox changes', () => {
        const edited = vi.fn();
        pad.onEdit = edited;
        $<HTMLInputElement>('#show-counts').dispatchEvent(new Event('input', {bubbles: true}));
        expect(edited).not.toHaveBeenCalled();
        fillIn();
        expect(edited).toHaveBeenCalledOnce();
    });

    it('says nothing when a field the page adds to the form is typed in, such as one for a WebID', () => {
        const edited = vi.fn();
        pad.onEdit = edited;
        const webId = document.createElement('input');
        $('#save-button').append(webId);
        webId.dispatchEvent(new Event('input', {bubbles: true}));
        expect(edited).not.toHaveBeenCalled();
        expect(wouldWarnOnLeaving()).toBe(false);
    });

    it('puts back the haiku saved last, with nothing to warn about', () => {
        pad.showHaiku({text: 'old pond\na frog'});
        expect(lines().map(line => line.value).slice(0, 2)).toEqual(['old pond', 'a frog']);
        expect(wouldWarnOnLeaving()).toBe(false);
        pad.showHaiku(null);
        expect(lines()[0].value).toBe('old pond');
    });

    it('empties, with nothing to warn about, once the haiku is forgotten, as with the Pod it was saved to', () => {
        pad.show({work: {status: 'saved-to-pod', kept: true}});
        fillIn();
        expect(wouldWarnOnLeaving()).toBe(true);
        pad.show({work: {status: 'none', kept: false}});
        expect(pad.getHaiku()).toEqual<Haiku>({text: ''});
        expect(lines().every(line => line.value === '')).toBe(true);
        expect(wouldWarnOnLeaving()).toBe(false);
    });

    it("keeps what's typed when something else changes, though nothing is kept yet", () => {
        const none = {status: 'none', kept: false} as const;
        pad.show({work: none});
        fillIn();
        // As when connecting a Pod fails before the haiku is kept: the work's part of the state is as it was.
        pad.show({work: none});
        expect(lines()[0].value).toBe('old pond');
        expect(wouldWarnOnLeaving()).toBe(true);
    });
});

describe('leaving the page', () => {
    it("warns about a haiku that isn't saved, until it's kept", () => {
        expect(wouldWarnOnLeaving()).toBe(false);
        fillIn();
        expect(wouldWarnOnLeaving()).toBe(true);
        pad.show({work: {status: 'saving-locally', kept: false}});
        expect(wouldWarnOnLeaving()).toBe(true);
        pad.show({work: {status: 'saved-locally', kept: true}});
        expect(wouldWarnOnLeaving()).toBe(false);
    });

    it('stops warning once the client says the haiku is kept, whatever the status', () => {
        fillIn();
        pad.show({work: {status: 'logging-in', kept: true}});
        expect(wouldWarnOnLeaving()).toBe(false);
    });

    it('still warns when a save fails', () => {
        fillIn();
        pad.show({work: {status: 'failed', kept: false}});
        expect(wouldWarnOnLeaving()).toBe(true);
    });

    it('warns again once the kept haiku is edited, until it is kept again', () => {
        const kept = {status: 'saved-to-pod', kept: true} as const;
        fillIn();
        pad.show({work: kept});
        fillIn();
        expect(wouldWarnOnLeaving()).toBe(true);
        // A change to anything else, such as the Pod's state, isn't the haiku being kept again.
        pad.show({work: kept});
        expect(wouldWarnOnLeaving()).toBe(true);
        pad.show({work: {status: 'saved-to-pod', kept: true}});
        expect(wouldWarnOnLeaving()).toBe(false);
    });
});

describe('the "Count syllables" checkbox', () => {
    it('remembers the setting for the next visit', () => {
        const box = $<HTMLInputElement>('#show-counts');
        expect(box.checked).toBe(true);
        box.checked = false;
        box.dispatchEvent(new Event('change'));
        expect($('#haiku-text').classList.contains('haiku-lines--no-counts')).toBe(true);

        document.body.innerHTML = PAGE_BODY;
        createPad(countSyllables);
        expect($<HTMLInputElement>('#show-counts').checked).toBe(false);
        expect($('#haiku-text').classList.contains('haiku-lines--no-counts')).toBe(true);
    });
});

it('shows the form once the font has loaded and the haiku saved last is put back', async () => {
    await document.fonts.load('1rem Fredoka');
    await new Promise(resolve => setTimeout(resolve));
    expect($('.pad').classList.contains('pad--loading')).toBe(true);
    pad.showHaiku(null);
    await vi.waitFor(() => expect($('.pad').classList.contains('pad--loading')).toBe(false));
});
