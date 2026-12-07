import path from 'node:path';

/** The root of this repository. */
const ROOT = path.join(import.meta.dirname, '..', '..');

export const APP_URL = 'http://localhost:8602/';

// A port of its own, not `just css-up`'s 3000, so the tests can run while that server is up.
export const CSS_PORT = 3002;
export const CSS_URL = `http://localhost:${CSS_PORT}`;

/** Where the tests' throwaway Community Solid Server keeps its data. It's wiped on every run. */
export const CSS_DATA = path.join(ROOT, '.css-data-e2e');
