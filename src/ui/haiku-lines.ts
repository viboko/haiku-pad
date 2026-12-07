/**
 * The haiku field: one small textarea per line, styled to look like a single text box, with each word's syllable count
 * shown under it, a total for each line and a total for the poem. Return, Backspace, the arrow keys and multi-line
 * pastes behave as they would in a single textarea, and a long line wraps.
 *
 * The counts are laid over the field, placed by measuring a hidden copy of each line. The copy is only ever measured,
 * never shown, and each line is its own textarea, so the counts stay lined up on mobile.
 */

/** The fewest and most syllables in a word or a line, allowing for casual reductions such as "fam'ly". */
export interface SyllableRange {
    min: number;
    max: number;
}

/** A word found in a line of text, with where it starts and how many syllables it has. */
export interface CountedWord {
    word: string;

    /** Where the word starts in the line. */
    index: number;
    syllables: SyllableRange;
}

/** Finds the words in a line of text, in order, and counts the syllables in each. */
export type SyllableCounter = (line: string) => CountedWord[];

const TARGET = [5, 7, 5];
const PLACEHOLDER = ['Ask the oak tree first', 'she may lend you her shadow', 'but never her roots'];

/**
 * The field always shows at least this many rows, so a haiku's shape is there from the start. As in a textarea, though,
 * a line only exists once Return makes it: until then its row just shows the placeholder, and can't be focused.
 */
const MIN_ROWS = 3;

/** The longest a line can be. */
const MAX_LENGTH = 60;
const ZERO_WIDTH_SPACE = '\u200b';

const format = ({min, max}: SyllableRange) => (min === max ? String(max) : `${min}–${max}`);

export interface HaikuLines {
    /** The poem, with its lines joined by newlines. */
    getText (): string;

    /** Replaces the poem, splitting it into lines at its newlines. */
    setText (text: string): void;

    /** Shows or hides the syllable counts and totals. They're shown to begin with. */
    showCounts (show: boolean): void;
}

interface Row {
    row: HTMLDivElement;
    input: HTMLTextAreaElement;

    /** A hidden copy of the line, laid out like it, to measure where its words and caret are. */
    mirror: HTMLDivElement;
    counts: HTMLDivElement;
    total: HTMLDivElement;
}

/**
 * Builds the field inside `root`, which should hold an element with the class `haiku-lines__rows` for the lines and
 * one with the class `haiku-lines__total` for the poem's total. `countSyllables` finds the words in a line and
 * counts their syllables: the field only shows the counts.
 */
export const createHaikuLines = (root: HTMLElement, countSyllables: SyllableCounter): HaikuLines => {
    const rowsEl = root.querySelector<HTMLElement>('.haiku-lines__rows')!;
    const grandTotal = root.querySelector<HTMLElement>('.haiku-lines__total')!;
    let rows: Row[] = [];

    /** How many of the rows are lines: the rest only show the placeholder. */
    let lineCount = 1;

    const values = () => rows.slice(0, lineCount).map(r => r.input.value);

    /** The lines up to the last one with anything on it: empty lines at the end don't count. */
    const usedLines = () => {
        const lines = values();
        while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
        return lines;
    };

    /** Tells the form the poem changed, for changes that don't raise an input event of their own. */
    const announceChange = () => root.dispatchEvent(new Event('input', {bubbles: true}));

    /** Copies `text` into the row's mirror, with each of the given words in a span of its own. */
    const layOut = ({mirror}: Row, text: string, words: CountedWord[] = []) => {
        const spans: HTMLSpanElement[] = [];
        const nodes: Node[] = [];
        let from = 0;
        const addText = (to: number) => {
            if (to > from) nodes.push(document.createTextNode(text.slice(from, to)));
            from = to;
        };
        for (const {word, index} of words) {
            addText(index);
            const span = document.createElement('span');
            span.textContent = word;
            nodes.push(span);
            spans.push(span);
            from = index + word.length;
        }
        addText(text.length);
        // So an empty line, or a trailing space, still takes up its row.
        nodes.push(document.createTextNode(ZERO_WIDTH_SPACE));
        mirror.replaceChildren(...nodes);
        return spans;
    };

    // Size the line to its wrapped text, and place each word's count under the middle of the word.
    const drawCounts = (r: Row, words: CountedWord[]) => {
        const spans = layOut(r, r.input.value, words);
        r.input.style.height = `${r.mirror.offsetHeight}px`;
        r.counts.replaceChildren(...words.map(({syllables}, i) => {
            const word = spans[i];
            const span = document.createElement('span');
            span.textContent = format(syllables);
            span.style.left = `${(word.offsetLeft + (word.offsetWidth / 2)).toFixed(1)}px`;
            span.style.top = `${word.offsetTop + word.offsetHeight}px`;
            span.classList.toggle('haiku-lines__count--either', syllables.min < syllables.max);
            return span;
        }));
    };

    /**
     * How far down the line's wrapped rows the given place in its text is. The whole line is laid out, with an empty
     * marker at that place, since half a word can fit on a row where the whole word doesn't.
     */
    const rowTop = ({input, mirror}: Row, at: number) => {
        const marker = document.createElement('span');
        mirror.replaceChildren(input.value.slice(0, at), marker, input.value.slice(at) + ZERO_WIDTH_SPACE);
        return marker.offsetTop;
    };

    /** Where the line's last wrapped row starts in its text. */
    const lastRowStart = (r: Row) => {
        const lastTop = rowTop(r, r.input.value.length);
        let at = r.input.value.length;
        while (at > 0 && rowTop(r, at - 1) === lastTop) at--;
        return at;
    };

    /** Where the line's first wrapped row ends in its text. */
    const firstRowEnd = (r: Row) => {
        const firstTop = rowTop(r, 0);
        let at = 0;
        while (at < r.input.value.length && rowTop(r, at + 1) === firstTop) at++;
        return at;
    };

    const update = () => {
        let poemMin = 0;
        let poemMax = 0;
        const isThreeLines = usedLines().length === 3;
        const counted = rows.map(r => countSyllables(r.input.value));
        rows.forEach((r, i) => {
            let min = 0;
            let max = 0;
            for (const {syllables} of counted[i]) {
                min += syllables.min;
                max += syllables.max;
            }
            poemMin += min;
            poemMax += max;
            r.total.textContent = max ? format({min, max}) : '';
            r.total.classList.toggle('haiku-lines__ok', isThreeLines && max > 0 && min <= TARGET[i] && TARGET[i] <= max);
        });
        grandTotal.textContent = format({min: poemMin, max: poemMax});
        grandTotal.classList.toggle('haiku-lines__ok', isThreeLines && poemMin <= 17 && 17 <= poemMax);
        // An empty poem can't be saved: the first line carries the message, so the form's own validation shows it.
        rows[0].input.setCustomValidity(usedLines().length ? '' : 'Write your haiku first.');
        // Like a textarea's placeholder, the example haiku shows only while the whole field is empty: one line with
        // nothing on it. Once Return has made a second line, the field isn't empty, even with no text yet.
        const isEmpty = lineCount === 1 && !values()[0];
        rows.forEach((r, i) => {
            r.input.placeholder = isEmpty ? (PLACEHOLDER[i] ?? '') : '';
            // The mirror lays out the placeholder while it shows, so the row grows if it wraps.
            drawCounts(r, counted[i]);
            if (!r.input.value && r.input.placeholder) {
                layOut(r, r.input.placeholder);
                r.input.style.height = `${r.mirror.offsetHeight}px`;
            }
        });
    };

    const moveTo = (input: HTMLTextAreaElement, caret: number) => {
        input.focus();
        const at = Math.min(caret, input.value.length);
        input.setSelectionRange(at, at);
    };

    /** Puts the caret at the end of the last line, as clicking below the text in a textarea does. */
    const moveToEnd = () => {
        const last = rows[lineCount - 1].input;
        moveTo(last, last.value.length);
    };

    // Rebuild every row from a list of lines, optionally putting the caret on one of them.
    const setLines = (lines: string[], focusIndex?: number, caret = 0) => {
        const shown = (lines.length ? lines : ['']).map(line => line.slice(0, MAX_LENGTH));
        lineCount = shown.length;
        while (shown.length < MIN_ROWS) shown.push('');
        for (const r of rows) r.row.remove();
        rows = shown.map(makeRow);
        rows.forEach((r, i) => {
            r.input.setAttribute('aria-label', `Line ${i + 1}`);
            if (i >= lineCount) {
                // Not a line yet, so out of reach of clicks, the keyboard and screen readers.
                r.input.readOnly = true;
                r.input.tabIndex = -1;
                r.row.setAttribute('aria-hidden', 'true');
            }
            rowsEl.append(r.row);
        });
        update();
        if (focusIndex !== undefined) moveTo(rows[focusIndex].input, caret);
    };

    // At the start of a line, Backspace joins it onto the line above.
    const onBackspace = (event: Event, r: Row) => {
        const i = rows.indexOf(r);
        if (i > 0 && r.input.selectionStart === 0 && r.input.selectionEnd === 0) {
            event.preventDefault();
            const lines = values();
            const above = lines[i - 1];
            if ((above + lines[i]).length > MAX_LENGTH) {
                // Joined, the line would be too long, so just go up to the end of the line above.
                moveTo(rows[i - 1].input, above.length);
                return;
            }
            lines.splice(i - 1, 2, above + lines[i]);
            setLines(lines, i - 1, above.length);
            announceChange();
        }
    };

    const onKey = (event: KeyboardEvent, r: Row) => {
        const i = rows.indexOf(r);
        const {input} = r;
        const caret = input.selectionStart ?? 0;
        if (event.key === 'Enter') {
            // Split the line at the caret, making a new line.
            event.preventDefault();
            const lines = values();
            lines.splice(i, 1, input.value.slice(0, caret), input.value.slice(input.selectionEnd ?? 0));
            setLines(lines, i + 1, 0);
            announceChange();
        } else if (event.key === 'Backspace') {
            onBackspace(event, r);
        } else if (event.key === 'ArrowUp' && i > 0 && rowTop(r, caret) === rowTop(r, 0)) {
            // From a line's first row, up goes to the last row of the line above, about as far along. Within a wrapped
            // line, it's left to the browser.
            event.preventDefault();
            const above = rows[i - 1];
            moveTo(above.input, lastRowStart(above) + caret);
        } else if (event.key === 'ArrowDown' && i < lineCount - 1 &&
            rowTop(r, caret) === rowTop(r, input.value.length)) {
            // From a line's last row, down goes to the first row of the line below.
            event.preventDefault();
            const below = rows[i + 1];
            moveTo(below.input, Math.min(caret - lastRowStart(r), firstRowEnd(below)));
        }
    };

    // Spread a multi-line paste across lines.
    const onPaste = (event: ClipboardEvent, r: Row) => {
        const pasted = event.clipboardData?.getData('text') ?? '';
        if (!pasted.includes('\n')) return;
        event.preventDefault();
        const i = rows.indexOf(r);
        const {input} = r;
        const parts = pasted.replace(/\r/g, '').split('\n');
        const last = parts.length - 1;
        parts[0] = input.value.slice(0, input.selectionStart ?? 0) + parts[0];
        const caret = parts[last].length;
        parts[last] += input.value.slice(input.selectionEnd ?? 0);
        const lines = values();
        lines.splice(i, 1, ...parts);
        setLines(lines, i + last, caret);
        announceChange();
    };

    const makeRow = (text: string): Row => {
        const row = document.createElement('div');
        row.className = 'haiku-lines__row';
        const field = document.createElement('div');
        field.className = 'haiku-lines__field';
        const input = document.createElement('textarea');
        input.rows = 1;
        input.value = text;
        input.maxLength = MAX_LENGTH;
        input.spellcheck = false;
        input.autocomplete = 'off';
        input.setAttribute('autocapitalize', 'sentences');
        input.enterKeyHint = 'next';
        const mirror = document.createElement('div');
        mirror.className = 'haiku-lines__mirror';
        mirror.setAttribute('aria-hidden', 'true');
        const counts = document.createElement('div');
        counts.className = 'haiku-lines__counts';
        counts.setAttribute('aria-hidden', 'true');
        const total = document.createElement('div');
        total.className = 'haiku-lines__line-total';
        field.append(input, mirror, counts);
        row.append(field, total);

        const r = {row, input, mirror, counts, total};
        input.addEventListener('input', update);
        input.addEventListener('keydown', event => onKey(event, r));
        // Android's on-screen keyboards often send no keydown for Backspace, but beforeinput catches it.
        input.addEventListener('beforeinput', event => {
            if (event.inputType === 'deleteContentBackward') onBackspace(event, r);
            // A line never holds a newline: Return makes a new line instead, and keyboards that skip keydown come here.
            if (event.inputType === 'insertLineBreak' || event.inputType === 'insertParagraph') {
                event.preventDefault();
                onKey(new KeyboardEvent('keydown', {key: 'Enter'}), r);
            }
        });
        input.addEventListener('paste', event => onPaste(event, r));
        // A row that isn't a line yet passes focus on, should anything still give it focus.
        input.addEventListener('focus', () => {
            if (rows.indexOf(r) >= lineCount) moveToEnd();
        });
        return r;
    };

    // Clicking or tapping a line puts the caret there as usual. Anywhere else in the field, it goes to the end of the
    // nearest line, or of the last line if that's below the lines, as in a textarea: a row that's only showing the
    // placeholder can't be clicked into.
    root.addEventListener('mousedown', event => {
        const target = event.target as Element;
        const index = rows.findIndex(x => x.row === target.closest('.haiku-lines__row'));
        const isLine = index >= 0 && index < lineCount;
        if (isLine && target.closest('textarea')) return;
        event.preventDefault();
        if (isLine) moveTo(rows[index].input, rows[index].input.value.length);
        else moveToEnd();
    });

    setLines([]);
    window.addEventListener('resize', update);
    // The counts are placed by measuring text, so place them again once Fredoka has loaded.
    void document.fonts.ready.then(update);

    return {
        getText: () => usedLines().join('\n'),
        setText: text => setLines(text.split('\n')),
        showCounts: show => {
            root.classList.toggle('haiku-lines--no-counts', !show);
            if (show) update();
        }
    };
};
