# Haiku Pad

A deliberately small app that saves haiku to a Solid Pod through Solid Accord's client, `@viboko/solid-accord-browser`,
with `@viboko/solid-accord-core`'s Vite plugin for its Client ID Document. It exists to check that their interface works
for an app that isn't Solid Blocks, and to show other publishers how to build a Solid Accord app. [README.md](README.md)
says how to run and test it.

- **Keep it an example.** The integration with Solid Accord should stay short and easy to read, so it shows Solid
  Accord's real API: `src/main.ts` uses the client directly, set up by the options in `src/accord.ts`, with
  `src/work.ts` turning a haiku into the client's work and back. It stays apart from the pad in `src/ui/` and the
  syllable counter in `src/syllables/`. None of those imports another, or anything outside itself: each has its own
  types, and `src/main.ts` connects them, handing the counter to the UI as a function. Where two folders' types have the
  same shape, such as the state of saving that the client gives and the Save button and the pad are shown, TypeScript
  checks they match in `main.ts`; where they differ, `main.ts` turns one into the other. No framework: plain TypeScript
  and Vite.
- **The Save button is `@viboko/solid-save-button`, one of Solid Accord's packages.** It knows nothing about Solid
  Accord or haiku, so other Solid Accord apps can use it too: it takes handlers and is shown the state, in its own types
  shaped like the client's. Change how it behaves in solid-accord, and how it looks here in `src/save-button.css`, which
  sets its `--ssb-…` custom properties.
- **Unit tests sit beside the code**, as `*.test.ts`, run by Vitest (`just unit`). UI tests run in jsdom against
  `index.html`'s markup. A word the counter gets wrong goes in the table at the top of `src/syllables/count.test.ts`.
- **Don't work around Solid Accord.** If the app needs a hook or a workaround because of how it behaves, that's a
  finding about its interface: raise it in solid-accord rather than patching around it here.
- The client, core, the Save button and the vocabulary are Solid Accord's packages, from npm at exact versions.
- Run `just typecheck`, `just lint`, `just build` and `just test` (the unit tests, then the e2e test) before a PR. The
  e2e test starts its own Solid server on :3002; the app runs on :8602.
- MIT licensed. Commit messages are plain sentences, not Conventional Commits.
