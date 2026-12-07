// @vitest-environment jsdom
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {createHaikuLines, type HaikuLines, type SyllableCounter} from './haiku-lines.ts';

/**
 * A stand-in for the real counter, so these tests are about the field rather than about English: each word has one
 * syllable, except that words in capitals have two, and "family" has two or three.
 */
const countSyllables: SyllableCounter = line => [...line.matchAll(/[A-Za-z]+/g)].map(({0: word, index}) => {
    if (word === 'family') return {word, index, syllables: {min: 2, max: 3}};
    const count = word === word.toUpperCase() ? 2 : 1;
    return {word, index, syllables: {min: count, max: count}};
});

let root: HTMLElement;
let field: HaikuLines;

const inputs = () => [...root.querySelectorAll('textarea')];
const lineTotals = () => [...root.querySelectorAll('.haiku-lines__line-total')].map(el => el.textContent);
const grandTotal = () => root.querySelector('.haiku-lines__total')!;

/** Types into a line, as the browser would: the value changes, then an input event. */
const type = (input: HTMLTextAreaElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input', {bubbles: true}));
};

const press = (input: HTMLTextAreaElement, key: string, caret: number) => {
    input.setSelectionRange(caret, caret);
    const event = new KeyboardEvent('keydown', {key, cancelable: true});
    input.dispatchEvent(event);
    return event;
};

beforeEach(() => {
    document.body.innerHTML = `
        <div class="haiku-lines">
            <div class="haiku-lines__rows"></div>
            <b class="haiku-lines__total"></b>
        </div>`;
    root = document.querySelector('.haiku-lines')!;
    field = createHaikuLines(root, countSyllables);
});

describe('the haiku field', () => {
    it('starts with one empty line, and three rows showing the example haiku', () => {
        expect(inputs()).toHaveLength(3);
        expect(field.getText()).toBe('');
        expect(inputs().map(input => input.placeholder)).toEqual([
            'Ask the oak tree first', 'she may lend you her shadow', 'but never her roots'
        ]);
        // Only the first row is a line: the others can't be typed in.
        expect(inputs().map(input => input.readOnly)).toEqual([false, true, true]);
    });

    it('gives back the text it was given, a line to each row', () => {
        field.setText('one\ntwo\nthree\nfour');
        expect(inputs().map(input => input.value)).toEqual(['one', 'two', 'three', 'four']);
        expect(field.getText()).toBe('one\ntwo\nthree\nfour');
    });

    it('leaves out empty lines at the end', () => {
        field.setText('one\n\ntwo\n\n  \n');
        expect(field.getText()).toBe('one\n\ntwo');
    });

    it('cuts a line down to 60 characters', () => {
        field.setText('a'.repeat(70));
        expect(field.getText()).toHaveLength(60);
    });

    it('hides the example haiku once Return has made a second line, even with nothing typed', () => {
        press(inputs()[0], 'Enter', 0);
        expect(inputs().map(input => input.placeholder)).toEqual(['', '', '']);
    });
});

describe('counting syllables', () => {
    it('uses the counter it is given, for each word, each line and the poem', () => {
        field.setText('ask the oak\nSHE MAY lend you\nshade');
        // The stand-in counts capitals as two.
        expect(lineTotals()).toEqual(['3', '6', '1']);
        expect(grandTotal().textContent).toBe('10');
        expect([...root.querySelectorAll('.haiku-lines__counts')].map(el => el.textContent))
            .toEqual(['111', '2211', '1']);
    });

    it('shows a range, marked as either, for a word that can be said two ways', () => {
        field.setText('my family');
        const counts = [...root.querySelectorAll('.haiku-lines__counts span')];
        expect(counts.map(el => el.textContent)).toEqual(['1', '2–3']);
        expect(counts[1].classList.contains('haiku-lines__count--either')).toBe(true);
        expect(lineTotals()[0]).toBe('3–4');
    });

    it('marks the lines and the poem that fit 5, 7 and 5', () => {
        field.setText('a b c d e\na b c d e f g\na b c d e');
        const lines = [...root.querySelectorAll('.haiku-lines__line-total')];
        expect(lines.map(el => el.classList.contains('haiku-lines__ok'))).toEqual([true, true, true]);
        expect(grandTotal().classList.contains('haiku-lines__ok')).toBe(true);
    });

    it("doesn't mark a poem that isn't three lines, whatever its counts", () => {
        field.setText('a b c d e\na b c d e f g\na b c d e\nx');
        expect(root.querySelector('.haiku-lines__ok')).toBeNull();
    });

    it('counts again as the user types', () => {
        type(inputs()[0], 'old pond');
        expect(lineTotals()[0]).toBe('2');
        expect(grandTotal().textContent).toBe('2');
    });

    it('can hide the counts', () => {
        field.showCounts(false);
        expect(root.classList.contains('haiku-lines--no-counts')).toBe(true);
        field.showCounts(true);
        expect(root.classList.contains('haiku-lines--no-counts')).toBe(false);
    });
});

describe('editing across lines', () => {
    it('splits a line at the caret on Return', () => {
        field.setText('old pond frog');
        const event = press(inputs()[0], 'Enter', 8);
        expect(event.defaultPrevented).toBe(true);
        expect(field.getText()).toBe('old pond\n frog');
        expect(document.activeElement).toBe(inputs()[1]);
    });

    it('joins a line onto the one above on Backspace at its start', () => {
        field.setText('old pond\nfrog');
        press(inputs()[1], 'Backspace', 0);
        expect(field.getText()).toBe('old pondfrog');
        expect(inputs()[0].selectionStart).toBe(8);
    });

    it("doesn't join lines that would be too long together, but moves up instead", () => {
        field.setText(`${'a'.repeat(40)}\n${'b'.repeat(30)}`);
        press(inputs()[1], 'Backspace', 0);
        expect(field.getText()).toBe(`${'a'.repeat(40)}\n${'b'.repeat(30)}`);
        expect(document.activeElement).toBe(inputs()[0]);
    });

    it('leaves Backspace alone in the middle of a line', () => {
        field.setText('old pond\nfrog');
        expect(press(inputs()[1], 'Backspace', 2).defaultPrevented).toBe(false);
    });

    it('spreads a pasted haiku across lines, around the caret', () => {
        field.setText('[]');
        const input = inputs()[0];
        input.setSelectionRange(1, 1);
        const paste = new Event('paste', {cancelable: true}) as ClipboardEvent;
        Object.defineProperty(paste, 'clipboardData', {value: {getData: () => 'one\r\ntwo\nthree'}});
        input.dispatchEvent(paste);
        expect(field.getText()).toBe('[one\ntwo\nthree]');
    });

    it('tells the form when the lines change without an input event of their own', () => {
        const onInput = vi.fn();
        root.addEventListener('input', onInput);
        press(inputs()[0], 'Enter', 0);
        expect(onInput).toHaveBeenCalled();
    });
});

describe('validation', () => {
    it("says the haiku is needed while it's empty", () => {
        expect(inputs()[0].validationMessage).toBe('Write your haiku first.');
        type(inputs()[0], 'pond');
        expect(inputs()[0].validationMessage).toBe('');
    });
});
