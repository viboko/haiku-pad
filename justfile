# List available recipes
default:
    @just --list

# Install the tools mise.toml pins, this app's dependencies, its lint tools and Playwright's browser
install:
    mise install
    npm ci
    npm ci --prefix lint
    npx playwright install chromium

# Serve the app on http://localhost:8602
dev:
    npm run dev

# Build the app into dist/, with its Client ID Document for SITE_URL (default https://haiku-pad.viboko.dev)
build:
    npm run build

# Start a local Community Solid Server on http://localhost:3000 to save to (its data persists in ./.css-data-dev)
css-up data=".css-data-dev":
    npx --yes @solid/community-server@7.2.0 --config @css:config/file.json --rootFilePath {{data}} --port 3000

# Remove everything saved in the `just css-up` server (restart it afterwards)
css-clean:
    rm -rf .css-data-dev

# Start from scratch: wipe and start the Solid server, serve the app, and open them in a fresh Chrome with the Solid file manager; Ctrl-C stops it all
dev-fresh:
    #!/usr/bin/env bash
    set -euo pipefail
    for port in 3000 8602; do
        if lsof -nP -iTCP:$port -sTCP:LISTEN >/dev/null; then
            echo "Something is already listening on :$port. Stop it (a running css-up or dev?) and try again." >&2
            exit 1
        fi
    done
    just css-clean
    # Stop both servers, and everything they started, when this recipe ends or is interrupted
    kill_tree() {
        local child
        for child in $(pgrep -P "$1"); do kill_tree "$child"; done
        kill "$1" 2>/dev/null || true
    }
    stop() {
        trap - EXIT INT TERM
        local child
        for child in $(pgrep -P $$); do kill_tree "$child"; done
    }
    # Chrome gets a throwaway profile, so nothing remembered from an earlier server survives: the app's connected Pod,
    # and the client ID the file manager was given, which the new server would reject as an unknown client
    profile=$(mktemp -d -t haiku-pad-chrome)
    trap 'stop; rm -rf "$profile"' EXIT
    trap 'exit 130' INT TERM
    just css-up &
    just dev &
    for port in 3000 8602; do
        until curl -s -o /dev/null "http://localhost:$port/"; do sleep 0.5; done
    done
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --user-data-dir="$profile" \
        --no-first-run --no-default-browser-check \
        http://localhost:3000/ http://localhost:8602/ https://filemanager.solid-experiments.org/login >/dev/null 2>&1 &
    wait

# Check the app's TypeScript
typecheck:
    npm run typecheck

# Run the unit tests, then the end-to-end tests
test: unit e2e

# Run the unit tests, which sit beside the code as `*.test.ts` (`just unit --watch` reruns them on each change)
unit *args:
    npx vitest run {{args}}

# Measure the unit tests' coverage, and print its summary (the HTML report is in coverage/)
coverage:
    npm run coverage

# Run the end-to-end tests (they start their own empty Solid server on :3002, and reuse a running `just dev`)
e2e *args:
    npx playwright test {{args}}

# `name` is a demo's folder in demo/, such as `just demo save-to-pod`, or `all` for every one of them.
# `voice` is a recording of the voice to clone, such as `just demo all ~/voice.wav`; without it, the model's own voice.
# Any options after it go to demo/narrate.py, such as `just demo all ~/voice.wav --cfg-weight 0.3`.
# Record the narrated demos into demo/output/, each with its video, subtitles and poster image (stop `just css-up` first)
demo name="all" voice="" *options:
    #!/usr/bin/env bash
    set -euo pipefail
    if [ "{{name}}" = all ]; then
        demos=$(for captions in demo/*/captions.ts; do basename "$(dirname "$captions")"; done)
    elif [ -f "demo/{{name}}/captions.ts" ]; then
        demos="{{name}}"
    else
        echo "No demo called {{name}} in demo/." >&2
        exit 1
    fi
    for demo in $demos; do
        echo "Recording the $demo demo"
        uv run demo/narrate.py "$demo" {{ if voice == "" { "" } else { "--voice-prompt " + voice } }} {{options}}
        npx playwright test --config demo/playwright.config.ts "demo/$demo/"
        node demo/mux-narration.ts "$demo"
        cwebp -quiet -q 90 "demo/output/$demo/$demo-poster.png" -o "demo/output/$demo/$demo-poster.webp"
    done

# Each lint recipe runs its tool at the version mise.toml pins, whatever else
# is on the PATH, so `just lint` checks exactly what CI's Lint job does.
pinned := "mise exec --"

# Run every lint check, at the versions mise.toml pins
lint: flint actionlint zizmor ruff markdownlint biome eslint

# Check the repo's files and folders against .flint
flint:
    {{ pinned }} flint

# Lint the GitHub Actions workflows, and the shell scripts inside them
actionlint:
    {{ pinned }} actionlint

# Audit the GitHub Actions workflows and Dependabot's config for security problems
zizmor:
    {{ pinned }} zizmor --offline .github

# Lint and format-check the demos' Python script
ruff:
    {{ pinned }} ruff check
    {{ pinned }} ruff format --check

# Lint every Markdown file
markdownlint:
    {{ pinned }} lint/node_modules/.bin/markdownlint-cli2

# Lint the TypeScript, the CSS and ESLint's config, which is JavaScript
biome:
    {{ pinned }} biome lint --error-on-warnings

# Check the doc comments: their syntax, and a blank line before each one (`just eslint --fix` adds them)
eslint *args:
    {{ pinned }} lint/node_modules/.bin/eslint --config lint/eslint.config.js . {{ args }}
