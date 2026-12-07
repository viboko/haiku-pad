import {describe, expect, it} from 'vitest';
import {countTextSyllables, countWordSyllables, textSyllableRange, wordSyllableRange} from './count.ts';

/**
 * Words and their syllables, one to a line: the word, then its count said carefully, or the fewest and most allowing
 * for casual reductions, like `2-3` for "fam'ly". Anything after a `#` is a note.
 *
 * When a word comes out wrong in the app, add it here, then fix the rules in `count.ts` until it passes. If it can't be
 * fixed yet, put it in KNOWN_WRONG below instead, with what it should be.
 */
const WORDS = `
    # Plain words
    pond            1
    frog            1
    splash          1
    haiku           2
    silent          2
    silence         2
    again           2
    over            2
    into            2
    forest          2
    banana          3   # not 2-3: ba-na-na can't drop a vowel, however fast it's said
    bananas         3
    Panama          3
    cinnamon        3

    # Silent e, -es and -ed
    make            1
    makes           1
    eye             1
    buses           2
    wishes          2
    jumped          1
    played          1
    wanted          2
    lovely          2   # not 1-2: the silent e is dropped once, not twice
    lonely          2
    namely          2
    statement       2
    carefully       3

    # Consonantal y
    yes             1
    beyond          2
    saying          2

    # One vowel group that is two syllables, or a syllabic l or r
    table           2
    tables          2
    called          1
    acre            2
    crying          2
    quiet           2
    science         2
    radio           3
    video           3
    idea            3
    being           2
    happier         3
    fluid           2

    # Silent groups
    something       2
    everything      3   # not 2-3: "every" is already said as two
    everyone        3
    everybody       4
    tongue          1
    unique          2

    # Casual reductions
    family          2-3
    different       2-3
    camera          2-3
    listening       2-3
    maintenance     2-3
    actually        2-4
    fire            1-2
    hour            1-2

    # Exceptions to the rules
    people          2
    business        2
    nuclear         3

    # Apostrophes, capitals and punctuation
    don't           1
    frog's          1
    someone's       2   # the word as it's said, which may be an exception, plus nothing for the 's
    else's          2   # but a syllable after a hissing sound
    horse's         2
    boss's          2
    judge's         2
    George's        2
    family's        2-3
    it's            1
    he's            1
    Frogs’          1
    SPLASH!         1
    !!!             0
`;

/** Words the rules get wrong, with what they should be. Each is expected to fail until the rules are fixed. */
const KNOWN_WRONG = `
    canary          3   # comes out 2-3: the elision rule doesn't know which syllable is stressed
`;

interface WordCase {
    word: string;
    min: number;
    max: number;
    line: string;
}

const parse = (table: string): WordCase[] => table.split('\n')
    .map(line => line.replace(/#.*/, '').trim())
    .filter(Boolean)
    .map(line => {
        const [word, count] = line.split(/\s+/);
        const [min, max = min] = count.split('-').map(Number);
        if (!word || Number.isNaN(min) || Number.isNaN(max)) throw new Error(`Can't read "${line}" in the table`);
        return {word, min, max, line};
    });

const show = ({min, max}: {min: number, max: number}) => (min === max ? String(min) : `${min}-${max}`);

describe('wordSyllableRange', () => {
    it.each(parse(WORDS))('$word has $min-$max', ({word, min, max}) => {
        expect(show(wordSyllableRange(word))).toBe(show({min, max}));
    });

    it.fails.each(parse(KNOWN_WRONG))('$word should have $min-$max (known wrong)', ({word, min, max}) => {
        expect(show(wordSyllableRange(word))).toBe(show({min, max}));
    });
});

describe('countWordSyllables', () => {
    // A word with a range may be said carefully either way, as "hour" is, so only the words with one count are checked.
    it.each(parse(WORDS).filter(({min, max}) => min === max))('$word has $max said carefully', ({word, max}) => {
        expect(countWordSyllables(word)).toBe(max);
    });
});

describe('a piece of text', () => {
    it.each([
        ['Ask the oak tree first', 5],
        ['she may lend you her shadow', 7],
        ['but never her roots', 5],
        ['', 0]
    ])('"%s" has %i', (text, count) => {
        expect(countTextSyllables(text)).toBe(count);
    });

    it('adds up the range of each word', () => {
        expect(textSyllableRange('my family by the fire')).toEqual({min: 6, max: 8});
    });
});
