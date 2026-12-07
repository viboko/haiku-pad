import {defineConfig} from 'vitest/config';

// Unit tests live beside the code they test, as `*.test.ts`. The end-to-end tests in e2e/ are Playwright's.
export default defineConfig({
    test: {
        include: ['src/**/*.test.ts'],
        setupFiles: ['src/test-setup.ts'],
        coverage: {
            include: ['src/**/*.ts'],
            exclude: ['src/**/*.test.ts', 'src/test-setup.ts'],
            reporter: ['text-summary', 'html', 'lcovonly']
        }
    }
});
