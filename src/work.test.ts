import {describe, expect, it} from 'vitest';
import {isEmpty, toHaiku, toWork} from './work.ts';

const HAIKU = {text: 'Ask the oak tree first\nshe may lend you her shadow\nbut never her roots'};

describe('toWork', () => {
    it('gives the client the text as a plain text file, titled with its first line', async () => {
        const work = toWork(HAIKU);
        expect(work.title).toBe('Ask the oak tree first');
        expect(work.data.type).toBe('text/plain');
        expect(await work.data.text()).toBe(HAIKU.text);
    });

    it.each([
        ['  \n  winter wind  \nhowls', 'winter wind'],
        ['', 'Untitled'],
        ['\n \n', 'Untitled']
    ])('titles %j with its first line that has words, or Untitled', (text, title) => {
        expect(toWork({text}).title).toBe(title);
    });
});

describe('toHaiku', () => {
    it('reads the haiku back from the work the client gives', async () => {
        const work = {title: 'Any title', data: new Blob([HAIKU.text], {type: 'text/plain'})};
        expect(await toHaiku(work)).toEqual(HAIKU);
    });

    it('gives null when nothing was saved', async () => {
        expect(await toHaiku(null)).toBeNull();
    });
});

describe('isEmpty', () => {
    it.each([['', true], [' \n\n', true], [HAIKU.text, false]])('says whether %j is empty', (text, empty) => {
        expect(isEmpty({text})).toBe(empty);
    });
});
