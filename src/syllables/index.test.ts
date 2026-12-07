import {describe, expect, it} from 'vitest';
import {countSyllables} from './index.ts';

describe('countSyllables', () => {
    it('finds each word, where it starts and its syllables', () => {
        expect(countSyllables('Her shadow, not roots')).toEqual([
            {word: 'Her', index: 0, syllables: {min: 1, max: 1}},
            {word: 'shadow', index: 4, syllables: {min: 2, max: 2}},
            {word: 'not', index: 12, syllables: {min: 1, max: 1}},
            {word: 'roots', index: 16, syllables: {min: 1, max: 1}}
        ]);
    });

    it('keeps apostrophes inside a word, but not around it', () => {
        expect(countSyllables("'don't'").map(w => w.word)).toEqual(["don't"]);
    });

    it('gives a range for a word that can be said either way', () => {
        expect(countSyllables('family')[0].syllables).toEqual({min: 2, max: 3});
    });

    it('finds nothing in a line with no words', () => {
        expect(countSyllables('  ... 17 !')).toEqual([]);
    });

    it('can be called again on the same line', () => {
        // The word pattern is global, so a stale lastIndex would skip words.
        expect(countSyllables('old pond')).toHaveLength(2);
        expect(countSyllables('old pond')).toHaveLength(2);
    });
});
