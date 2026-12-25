# Changelog

All notable changes to `webscraping-ai-cli` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- `--proxy auto` on the page commands: tries datacenter, then residential, then stealth in one request and bills only the tier that worked (can't be combined with `--custom-proxy`). Previously a usage error.
- Failed page requests print the API's `error_code` and its `next_step` as CLI flags on stderr (e.g. `next_step: retry with --proxy residential`), under the error message. `serp`/`data` print `error_code` when the API sends one.
- Agent skill: installable with `npx skills add webscraping-ai/webscraping-ai-cli`; new sections on reading `error_code`/`next_step` and retrying with the suggested flags, on treating scraped content as data rather than instructions, and on the hosted MCP server (`https://mcp.webscraping.ai/mcp`, OAuth) as an alternative route.

### Changed

- Docs and help: `--timeout` max is 25000 ms (larger values are capped by the API), not 30000.
- Docs and help: `selected` without a selector, or with one that matches nothing, fails with a 400 "Element not found" (exit 3); it never returns the whole page.
- Docs: `data --country` defaults to `us`, but a dedicated parser may use the site's own country or a fixed route.
- Docs: `data` lists the retryable, uncharged 500 `timeout` and `ai_unavailable` errors; the books.toscrape.com example now shows type `book` and currency `£`.
- Agent skill: recommends `--proxy auto` when a request is blocked instead of tier advice by site type, and names no specific sites.
- Agent skill: drops the claim that `--format text` strips markup (`selected` returns the inner HTML of the first matching element; `--format json` wraps it as `{"result": ...}`); the `--proxy` list includes `auto`; the API documentation link points to https://webscraping.ai/docs.
- Docs and help: `text` returns the page's main content as Markdown (not "visible text"); `--js-script` is run only by `html`; the smoke test and agent-skill example use `title` (and `p`) on example.com, which no longer has an `<h1>`.
- Smoke script: the any-site `data` check names 500 `ai_unavailable` as an accepted error.
- Docs, help and code comments: `selected-multiple` needs at least one `--selector` (required in the API spec); without one the API returns a billed `[[]]`, not whole-page HTML. Agent skill: `search_information.total_results` is no longer listed among the optional `serp` fields (the API no longer returns it).
- Agent skill: `selected-multiple` returns one array per `--selector`, in the order given (the API returns that shape since 2026-12-06); the old note said all matches came back concatenated in one array. A new gotcha says an oversized `ask --question` value or `extract --fields` object fails with an error, and a URL that points to a private or internal address gets a 400 (exit 3); neither is charged.
- Docs: `serp --page`/`--pages` no longer state numeric limits (the old 1–100 and up to 5 are out of date); the current limits are in the API docs (https://webscraping.ai/docs#serp). Help text, README and the agent skill.
- **Breaking:** requires Node.js 22 or newer (`engines.node` was `>=20`; Node 20 reached end of life on 2026-04-30). The bundle targets `node22` and the agent skill says Node.js 22+. CI tests on Node 22, 24 and 26.

## 1.3.0 — 2026-10-24

### Added

- `serp` flags for where the search runs from and how many pages it returns: `--location` (a name such as `Austin, TX` or `Austin,Texas,United States`, or a location id; sent as given), `--uule`, `--lat`/`--lon` (decimal degrees; negative values work as written, e.g. `--lat -33.86`), `--radius` (meters) and `--pages` (up to 5 consecutive pages as one de-duplicated list, billed per results page returned; see https://webscraping.ai/docs#serp). Every search runs from one fixed location (the location flags, otherwise the capital of the `--gl` country), so repeats and later pages are consistent, and `--gl` defaults to that location's country.
- `--pages` and `--radius` must be integers >= 1 and `--lat`/`--lon` plain decimal numbers; anything else exits 2 before stdin is read or the key is resolved. Combinations and upper limits are checked by the server (400, exit 3, not charged).
- `serp-locations [query]` subcommand wrapping the new `/serp/locations` endpoint: looks up names for `serp --location` and prints the JSON array (`id`, `canonical_name`, `country_code`, `target_type`, `reach`, `gps`, …), most populous first. `--limit <n>` (integer >= 1, exit 2 otherwise; at most 10) and the usual `-k`/`-o`/`--pretty`/`--no-pretty`. A lone `-` exits 2 (no stdin mode). Free on the server. `from_cli` isn't sent on it (the SDK method takes only `q` and `limit`), the same as `account`.
- Bundled agent skill documents the location flags, `--pages` and `serp-locations`.
- Smoke script adds a `serp --location 'Austin, TX' --pages 2` call (checks `search_parameters.location_used` contains `Austin` and non-empty `organic_results`) and a `serp-locations austin --limit 3` call (checks a non-empty list whose first `canonical_name` contains `Austin`).

### Changed

- Requires `webscraping-ai` SDK `^4.3.0` (adds the `serp()` location/pages options and `serpLocations()`).
- Docs: stop stating credit prices (they're set server-side and change); link to https://webscraping.ai/docs pricing instead.

## 1.2.1 — 2026-09-26

### Security

- Dev dependencies updated for open Dependabot alerts (`vitest` 3 → 4, `vite`, `postcss`, `js-yaml`, `brace-expansion`). No command or behavior changes.

## 1.2.0 — 2026-09-25

### Added

- `data <url>` subcommand wrapping the new `/data` endpoint: structured JSON for a page on a supported site (e.g. YouTube, TikTok, X, LinkedIn, Instagram, Reddit; more are added server-side). Flags: `--country` (proxy country, `us` by default), `--transcript` (YouTube videos only; if the transcript fetch itself fails, the whole request fails with a 500, exit 7, not charged), `--transcript-language`, and a repeatable `--param key=value` passed through as-is for site-specific parameters. `-` reads one URL per line from stdin (stops at the first failing item, like every command); `-o` and `--pretty`/`--no-pretty` work as on `serp`. The scrape flags (`--js`, `--proxy`, `--headers`, …) don't apply and aren't registered on it. Priced per site (see https://webscraping.ai/docs#data).
- The URL is sent exactly as given and never checked against a list of sites. An unsupported URL or page type returns a 400 that is not charged (exit 3); its message lists what is supported. A blank URL exits 2 before any request.
- `--param` rejects, with exit 2 before any request: a missing `=` or empty key, a repeated key, `api_key`, `url`, `from_cli`, `__proto__`, and keys that have their own flag (`country`, `transcript`, `transcript_language` — the message names the flag).
- Bundled agent skill documents when to reach for `data` before scraping a supported site yourself.
- Smoke script adds a YouTube `data` call (checks `parse_status` `ok`, provider `youtube`, a non-empty `data.title`) and an example.com call that must exit 3 with a server 400 whose message contains `Unsupported URL`.

### Changed

- Requires the `webscraping-ai` SDK release after 4.1.0 (adds `data()` and the `params` pass-through on `serp()`/`data()`).
- `from_cli` is now sent on `serp` and `data`, through the SDK's `params` pass-through (closes the known gap: SDK 4.1.0's `serp()` dropped it).

### Fixed

- `-o/--output` in stdin batch mode is truncated when the batch starts, so an empty stdin or a failing first item no longer leaves the previous run's content in the file.

## 1.1.0 — 2026-09-25

### Added

- `serp <query>` subcommand (alias `search`) wrapping the new `/serp` endpoint: parsed Google search results as JSON. Flags: `--engine` (`google`), `--gl`, `--hl`, `--page <n>`. Multi-word queries don't need quoting; `-` reads one query per line from stdin. The scrape flags (`--js`, `--proxy`, `--country`, …) don't apply and aren't registered on it. Priced per search (see https://webscraping.ai/docs#serp).
- Bundled agent skill documents when to reach for `serp` (query-first research) instead of scraping a search URL.

### Changed

- Requires `webscraping-ai` SDK `^4.1.0` (adds `serp()`).
- `serp --page` is validated strictly (digits only, >= 1): `1.5`, `2abc` and `0` are rejected with exit code 2 before stdin is read or the key is resolved (the server also rejects them with a 400, not billed; checking client-side saves the round trip). Pages are 1–100: the server rejects a `page` above 100 with a 400.
- `serp` stdin batches skip only blank lines, so `#hashtag` queries are searched rather than dropped as comments. URL commands still treat `#` lines as comments.
- `serp` sends the query as typed (whitespace-only queries are still rejected). `from_cli` is not sent on `serp`: the SDK forwards only the SERP parameters.

### Fixed

- `--pretty` / `--no-pretty` no longer fail with "option '--no-pretty' cannot be used with option '--no-pretty'" (a self-conflict on every scrape command and `serp`).
- `-o/--output` in stdin batch mode kept only the last result; the file is now truncated once and each result appended.
- Error messages printed to stderr redact the API key and any `api_key=...` pattern (an HTML error body echoing the request URL used to print the key).
- Smoke script (`npm run smoke`) now checks results, not just exit codes: `serp` needs non-empty `organic_results` and a matching `search_parameters.q`, `selected-multiple` needs a non-empty inner array; signal-killed runs fail; page commands run with `--no-js --proxy datacenter` to keep the sweep cheap; FAIL lines redact the key.

## 1.0.2 — 2026-07-17

### Changed

- Documentation: expanded README — API docs, signup/dashboard links, badges, and links to the other official clients; package metadata homepage now points to https://webscraping.ai where it previously pointed at GitHub.

## [1.0.1] — 2026-06-21

### Fixed

- `auth set` now enforces `0600` permissions on an existing credential file, not only when creating it.
- `selected` and `selected-multiple` no longer require a selector; omitting it returns whole-page HTML, matching the API.

## [1.0.0] — 2026-05-19

Initial release.

### Added

- Seven endpoint subcommands wrapping the WebScraping.AI API:
  `html`, `text`, `selected`, `selected-multiple`, `ask`, `extract`, `account`.
- `auth set` / `auth show` / `auth clear` for managing the API key in
  `~/.config/webscraping-ai/config.json` (alternative to the
  `WEBSCRAPING_AI_API_KEY` environment variable).
- `setup skill` installs a bundled AI agent skill into Claude Code, Cursor,
  Windsurf, Kiro, OpenCode, Gemini CLI, GitHub Copilot, Augment, and Factory.
- Two executable names: `webscraping-ai` (primary) and `wsai` (short alias).
- Stdin batch mode: piping URLs to a command runs it per line.
- Common scraping flags (`--js/--no-js`, `--proxy`, `--country`, `--device`,
  `--timeout`, `--js-timeout`, `--wait-for`, `--headers`, `--js-script`,
  `--custom-proxy`, `--error-on-404`, `--error-on-redirect`).
- Output controls: `--output FILE`, `--format text|json`, `--pretty`.
