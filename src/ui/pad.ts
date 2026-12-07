/**
 * The pad itself: the form with the haiku and the "Count syllables" checkbox. Nothing here knows about Solid Accord, the
 * Save button or how syllables are counted: it deals only in its own types, and imports nothing from outside `ui/`.
 * It's the part of the app that would exist anyway, and `main.ts` plugs saving and counting in beside it.
 */

import {createHaikuLines, type SyllableCounter} from './haiku-lines.ts';

export type {CountedWord, SyllableCounter, SyllableRange} from './haiku-lines.ts';

/** A haiku as the pad holds it: just its text. */
export interface Haiku {
    text: string;
}

/**
 * Where the haiku is, as far as the pad cares: `none` when there isn't one kept anywhere, as once it's forgotten with
 * the Pod it was saved to; or where its last save got to.
 */
export type HaikuWork = {
    status: 'none' | 'saving-locally' | 'saved-locally' | 'saving-to-pod' | 'saved-to-pod' | 'logging-in' | 'failed';

    /** Whether the haiku is kept, in the browser or the Pod, so leaving the page loses nothing. */
    kept: boolean;
};

/** What the pad is shown each time where the haiku is changes, or anything else about saving does. */
export interface PadState {
    work: HaikuWork;
}

export interface Pad {
    /** The haiku in the form. */
    getHaiku (): Haiku;

    /** Called each time the haiku is edited. */
    onEdit: (() => void) | null;

    /**
     * Shows where the haiku is, each time anything about saving changes. Only a change to `work`, as a new object,
     * changes anything: when the haiku has just been kept, leaving the page needn't warn until it's edited again, and
     * when it has just been forgotten, the pad empties to match.
     */
    show (state: PadState): void;

    /**
     * Puts back the haiku saved last, if there is one. Call it on every page load: the form stays hidden until then,
     * so whatever the page says about the haiku, such as whether it's saved, can be set in the same breath, and the
     * form appears with it all in place.
     */
    showHaiku (haiku: Haiku | null): void;
}

/** Where the "Count syllables" checkbox's setting is kept between visits. */
const SHOW_COUNTS_KEY = 'haiku-pad:count-syllables';

/**
 * The longest the form stays hidden waiting for Fredoka and the haiku saved last, so a slow font, or a slow browser
 * storage, never keeps it from showing.
 */
const LOAD_WAIT_MS = 1000;

/** Builds the pad on the page's form. `countSyllables` counts the syllables in a line of the haiku. */
export const createPad = (countSyllables: SyllableCounter): Pad => {
    const haikuText = document.querySelector<HTMLElement>('#haiku-text')!;
    const haikuLines = createHaikuLines(haikuText, countSyllables);
    const showCountsBox = document.querySelector<HTMLInputElement>('#show-counts')!;

    // Warn before the page is left with a haiku that isn't saved.
    let hasUnsavedChanges = false;
    window.addEventListener('beforeunload', event => {
        if (hasUnsavedChanges) event.preventDefault();
    });

    // Remember whether syllables are counted between visits. Storage can be blocked, as in some private windows, and
    // then counting is simply on each time.
    try {
        showCountsBox.checked = localStorage.getItem(SHOW_COUNTS_KEY) !== 'false';
    } catch { /* Counting stays on. */ }
    haikuLines.showCounts(showCountsBox.checked);
    showCountsBox.addEventListener('change', () => {
        haikuLines.showCounts(showCountsBox.checked);
        try {
            localStorage.setItem(SHOW_COUNTS_KEY, String(showCountsBox.checked));
        } catch { /* It's just not remembered. */ }
    });

    // Show the form, hidden by the `pad--loading` class until now, once it's built, Fredoka has loaded and the haiku
    // saved last is put back, so it appears as it will stay rather than shifting as the rows, the setting, the font
    // and the haiku arrive, and with anything set alongside the haiku, such as whether it's saved, already right.
    let haikuPutBack!: () => void;
    const haikuShown = new Promise<void>(resolve => {
        haikuPutBack = resolve;
    });
    const fontLoaded = document.fonts.load('1rem Fredoka').catch(() => undefined);
    const loadWait = new Promise(resolve => setTimeout(resolve, LOAD_WAIT_MS));
    void Promise.race([Promise.all([fontLoaded, haikuShown]), loadWait]).then(() => {
        document.querySelector('.pad')!.classList.remove('pad--loading');
    });

    const getHaiku = (): Haiku => ({text: haikuLines.getText()});

    /** The work shown last, so a state that changes something else, such as whether a Pod is connected, is told apart. */
    let shownWork: HaikuWork | null = null;

    const pad: Pad = {
        getHaiku,
        onEdit: null,
        show ({work}) {
            if (work === shownWork) return;
            shownWork = work;
            if (work.kept) hasUnsavedChanges = false;
            if (work.status === 'none') {
                haikuLines.setText('');
                hasUnsavedChanges = false;
            }
        },
        showHaiku (haiku) {
            if (haiku) haikuLines.setText(haiku.text);
            haikuPutBack();
        }
    };

    // Only typing in the haiku is an edit: the checkbox is a setting, and fields the page adds to the form, such as
    // one for a WebID, aren't the haiku.
    haikuText.addEventListener('input', () => {
        hasUnsavedChanges = true;
        pad.onEdit?.();
    });

    return pad;
};
