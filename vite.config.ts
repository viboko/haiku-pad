import {readFileSync} from 'node:fs';
import {defineConfig, type Plugin} from 'vite';
import {solidClientId} from '@viboko/solid-accord-core/vite';
import {IDENTITY} from './src/accord.ts';

/**
 * Copies Fredoka's licence into the build, which the font's licence asks for. Vite's own list of licences leaves it
 * out, because it only covers packages imported from JavaScript, and the font is imported from CSS.
 */
const fontLicence = (): Plugin => ({
    name: 'haiku-pad-font-licence',
    generateBundle () {
        this.emitFile({
            type: 'asset',
            fileName: 'fredoka-licence.txt',
            source: readFileSync(new URL('node_modules/@fontsource/fredoka/LICENSE', import.meta.url))
        });
    }
});

export default defineConfig({
    plugins: [
        solidClientId(IDENTITY, {
            // The address the build is deployed at, which its Client ID Document names.
            siteUrl: process.env.SITE_URL || 'https://haiku-pad.viboko.dev'
        }),
        fontLicence()
    ],
    build: {
        // The licences of the packages in the build, which minifying strips from the JavaScript
        license: {fileName: 'licences.md'}
    },
    // Listen on the local network too, so the app can be tried on a phone on the same wifi.
    server: {
        host: true,
        port: 8602,
        strictPort: true
    },
    preview: {
        host: true,
        port: 8602,
        strictPort: true
    }
});
