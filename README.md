<img src="public/icons/favicon.svg" alt="" width="96" height="96">

# Haiku Pad

A tiny editor for writing haiku that saves each one to your own [Solid](https://solidproject.org/) Pod. Try it at
[haiku-pad.viboko.dev](https://haiku-pad.viboko.dev).

It's an example of an app built on Solid Accord's client, `@viboko/solid-accord-browser`, which does all the Solid work:
keeping the haiku in the browser, finding your provider, logging in, and writing it to your Pod. It uses the client
directly, set up in [`src/accord.ts`](src/accord.ts) and connected in [`src/main.ts`](src/main.ts).

It's deliberately small: a haiku and a save button, for one haiku at a time. Saving keeps it in the browser,
and it's back when you reload. The Save button's right-hand half shows where saves go, and opens a panel where "Connect
my Pod" logs in to your Solid provider and saves the haiku to your Pod, in a
`haiku-pad/` container at the root, as `content.txt` and a `meta.ttl` in a container of its own named by a UUID, titled
with the haiku's first line. From then on, each save replaces it there. "Disconnect" forgets your Pod and the haiku in
this browser, so the next save starts a new one.

The haiku field counts syllables as you type, with a count under each word and a total for each line. That has nothing
to do with Solid Accord. The field is UI, in [`src/ui/haiku-lines.ts`](src/ui/haiku-lines.ts), and only shows the
counts: the counting is a small English syllable counter in [`src/syllables/`](src/syllables/), which
[`src/main.ts`](src/main.ts) hands to the pad as a function. When a word is counted wrong, add it to the table at the
top of [`src/syllables/count.test.ts`](src/syllables/count.test.ts) and change the rules in
[`count.ts`](src/syllables/count.ts) until it passes.

## Running it

You need [mise](https://mise.jdx.dev/), which installs the versions of Node, just and the lint tools that
[`mise.toml`](mise.toml) pins, and [just](https://just.systems/) to run `just install`.

```sh
just install   # installs the app, its linter and Playwright's browser
just css-up    # a local Community Solid Server on http://localhost:3000, in another terminal
just dev       # the app on http://localhost:8602
```

To save to a Pod, sign up on the local server and create a Pod, then open the panel from the right-hand half of the Save
button, choose "Connect my Pod" and give it your WebID, such as `http://localhost:3000/my-pod/profile/card#me`. `just
css-clean` wipes what the local server holds. After a wipe, saves say the Pod can't be reached; "Disconnect", then
connect again.

`just dev-fresh` does all of that at once: it wipes the Solid server's data, starts the server and the app, and opens
them in a Chrome with a throwaway profile, so no site remembers a Pod or a login from an earlier server. Beside them
is the [Solid file manager](https://filemanager.solid-experiments.org/), to look inside the Pod. Ctrl-C stops both
servers and that Chrome.

`just dev` also serves the app on your machine's network address, such as `http://192.168.1.10:8602`, to try it on a
phone on the same wifi. Logging in and saving need `localhost` or HTTPS, though, because Solid's login only works in a
secure context, and a Solid server on `localhost` can't be reached from the phone.

## Testing it

`just test` runs the unit tests, then the end-to-end test. `just typecheck`, `just lint` and `just build` are the
other checks CI runs. `just coverage` measures the unit tests' coverage, which each pull request's Coverage check
compares with its base.

`just lint` runs every linter, each at the version `mise.toml` pins, so it checks exactly what CI does:
[flint](https://github.com/viboko/flint) checks the files and folders against [`.flint`](.flint), actionlint and
zizmor check the workflows, markdownlint the Markdown, and Biome the TypeScript, JavaScript and CSS. ESLint checks the
doc comments' TSDoc syntax and that each has a blank line before it, which `just eslint --fix` adds. ESLint and
markdownlint are in `lint/`, with their own package, because ESLint's TypeScript parser needs TypeScript 6.

- `just unit` runs the unit tests with [Vitest](https://vitest.dev/). Each sits beside the code it tests, as
  `*.test.ts`, and the ones for the UI run in [jsdom](https://github.com/jsdom/jsdom) against the page's real markup.
  `just unit --watch` reruns them as you change things.
- `just e2e` runs the end-to-end test in [`e2e/`](e2e/), which starts its own empty Solid server on :3002, signs up,
  saves a haiku in the browser, connects the Pod (logging in on the way), and checks the haiku reached it.

## How it uses Solid Accord

The client is set up in [`src/accord.ts`](src/accord.ts), kept apart from the pad in [`src/ui/`](src/ui/), the syllable
counter in [`src/syllables/`](src/syllables/) and the Save button, which is
[`@viboko/solid-save-button`](https://github.com/viboko/solid-accord/tree/main/packages/save-button), for any Solid
Accord app to use. None of them knows about another, or imports anything from the others: each has its own types. Where
the shapes match, as with the Save button's state, which is shaped like the client's, they're passed straight on, and
TypeScript checks they fit. [`src/main.ts`](src/main.ts) makes Solid Accord's client and connects them in a few lines,
each the same: the Save button's handlers call the client, and the client's state goes to the button and the pad. That's
how it would look added to an existing app.

- [`@viboko/solid-save-button`](https://github.com/viboko/solid-accord/tree/main/packages/save-button) is the Save
  button, which puts the client's failures in words. [`src/save-button.css`](src/save-button.css) themes it to suit the
  page, setting its font and colours.

- [`src/accord.ts`](src/accord.ts) exports `IDENTITY`, how the app identifies itself to a Solid provider, which is
  just its name, and `CLIENT_OPTIONS`: the app's container, file extension and media type, and what kind of work a
  haiku is. `main.ts` gives both to the client's `createClient`.
  [`vite.config.ts`](vite.config.ts) gives the same `IDENTITY` to core's Vite plugin,
  `@viboko/solid-accord-core/vite`, which serves the app's Solid-OIDC Client ID Document from the dev server, and
  writes it into a build for the address in `SITE_URL`, by default `https://haiku-pad.viboko.dev`.
- In `main.ts`, the client's handler, `onStateChange`, hears the state of the Pod and the haiku, which it shows to both
  the Save button and the pad, which warns before the page is left with a haiku that isn't kept, and empties when the
  haiku is forgotten with the Pod. The Save button's handlers call the client's `save`, `connectPod` and
  `disconnectPod`, and the client's `resumeSession` runs on every page load, putting back the haiku saved last.
- [`src/work.ts`](src/work.ts) turns the pad's `Haiku`, which is just its text, into the client's work, a title and a
  file, and back.

Solid Accord's packages come from npm, and their source is in
[viboko/solid-accord](https://github.com/viboko/solid-accord), with their API reference at
[solid-accord.viboko.dev](https://solid-accord.viboko.dev).

## Dependencies

[Dependabot](.github/dependabot.yml) opens a PR each week for newer npm packages, in the app and in `lint/`, and for
newer GitHub Actions, waiting a week after each release. That includes Solid Accord's packages. It doesn't read
[`mise.toml`](mise.toml), so the tools pinned there are bumped by hand: change the version, run `mise lock`, and commit
both files.

## Recording the demo

```sh
just demo                          # record every demo
just demo save-to-pod ~/voice.wav  # record one, in a cloned voice
```

`demo/` holds the narrated demo videos, re-recorded after every release. Each demo has a folder of its own, such as
`demo/save-to-pod/`, holding its script (`<demo>.spec.ts`, a Playwright test that drives the app) and its narration
(`captions.ts`). What they share is at the root of `demo/`: the Playwright config, the narrator that paces a demo to its
narration, the title and end cards (`splash.html`), and the scripts that voice the narration (`narrate.py`, with
[Chatterbox](https://github.com/resemble-ai/chatterbox) running locally) and mix it into the video
(`mux-narration.ts`). Those are copied from [Solid Blocks](https://github.com/viboko/solid-blocks/tree/main/demo), and
kept in step with it.

Recording needs [uv](https://docs.astral.sh/uv/), ffmpeg and cwebp, and the port of `just css-up`, which it uses with
data of its own. Everything it makes goes in `demo/output/<demo>/`, which git ignores: the video, subtitles and poster
image, and the narration clips, which are only voiced again when their text or settings change, so keep `demo/output/`
between recordings.

## Deploying it

The app's own version, in `package.json`, says what's deployed. To deploy, bump it, then push a tag for it, such as
`v0.1.0`: [`deploy.yml`](.github/workflows/deploy.yml) builds the app and deploys it to GitHub Pages, at
[haiku-pad.viboko.dev](https://haiku-pad.viboko.dev).

## How this is built

Haiku Pad is written with an AI coding assistant, [Claude Code](https://claude.com/claude-code). Every change reaches
`main` through a pull request that the maintainer reviews and merges, once the type checks, tests and linters pass.
Commits made with Claude Code say so, in a `Co-Authored-By` line.

## Licence

MIT. See [LICENSE](LICENSE). A build includes the licences of what it bundles: the npm packages' in `licences.md`, and
the Fredoka font's in `fredoka-licence.txt`.

Contributions need a Contributor Licence Agreement: see [CONTRIBUTING.md](CONTRIBUTING.md).
