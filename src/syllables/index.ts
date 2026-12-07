/**
 * Counts syllables in a line of text. The counting itself is in `count.ts`, a small English syllable counter; this
 * finds the words in a line and counts each. It knows nothing about the pad, and imports nothing from outside
 * `syllables/`: its result has the shape the pad's `SyllableCounter` asks for, and `main.ts` hands it to the pad.
 */

import {WORD, wordSyllableRange, type SyllableRange} from './count.ts';

export type {SyllableRange} from './count.ts';

/** A word found in a line of text, with where it starts and how many syllables it has. */
export interface CountedWord {
    word: string;

    /** Where the word starts in the line. */
    index: number;
    syllables: SyllableRange;
}

/** Finds the words in a line of text, in order, and counts the syllables in each. */
export const countSyllables = (line: string): CountedWord[] =>
    [...line.matchAll(WORD)].map(match => ({
        word: match[0],
        index: match.index,
        syllables: wordSyllableRange(match[0])
    }));
