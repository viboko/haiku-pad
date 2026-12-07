/**
 * How the app sets up Solid Accord's client, `@viboko/solid-accord-browser`, which does all the Solid work. `main.ts`
 * gives `IDENTITY` and `CLIENT_OPTIONS` to its `createClient`, and `vite.config.ts` gives the same `IDENTITY` to the
 * Vite plugin from `@viboko/solid-accord-core`, which serves the Client ID Document, so the two can't disagree. This
 * file imports nothing else from the app.
 */

import type {ClientIdentity, ClientOptions} from '@viboko/solid-accord-browser';

/**
 * How the app identifies itself to a Solid provider: by name. After logging in, the provider sends the user back to the
 * app's root, the page Haiku Pad is.
 */
export const IDENTITY: ClientIdentity = {clientName: 'Haiku Pad'};

/** How the client is set up for the app, besides its identity: chiefly, where its work is saved. */
export const CLIENT_OPTIONS: ClientOptions = {
    // The haiku is kept in the browser, and once a Pod is connected, in a haiku-pad/ container at its root, as
    // content.txt in a container of its own.
    containerName: 'haiku-pad',
    fileExtension: 'txt',
    contentType: 'text/plain',
    // What a haiku is, so that other apps can find it: a creative work that's a poem, in the genre haiku. The values
    // are Wikidata's concepts, which any app can match.
    workKind: {
        properties: {
            'https://schema.org/additionalType': 'http://www.wikidata.org/entity/Q5185279', // poem
            'https://schema.org/genre': 'http://www.wikidata.org/entity/Q37707' // haiku
        }
    }
};
