/**
 * Fills in what jsdom lacks, for the tests that run in it (`@vitest-environment jsdom`): font loading, which the pad
 * waits on.
 */

if (typeof document !== 'undefined') {
    Object.defineProperty(document, 'fonts', {
        configurable: true,
        value: {load: () => Promise.resolve([]), ready: Promise.resolve()}
    });
}
