# webscraping-ai-cli

[![npm](https://img.shields.io/npm/v/webscraping-ai-cli.svg)](https://www.npmjs.com/package/webscraping-ai-cli)
[![CI](https://github.com/webscraping-ai/webscraping-ai-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/webscraping-ai/webscraping-ai-cli/actions/workflows/ci.yml)

Official command-line client for the [WebScraping.AI](https://webscraping.ai) API. Fetch HTML, page content as Markdown, AI-extracted data, or single CSS selections from any URL — with JavaScript rendering, residential / stealth proxies, and per-country geolocation. See the [API documentation](https://webscraping.ai/docs) for the full parameter reference.

Ships with an **AI agent skill** that you can install into Claude Code, Codex, Cursor, Windsurf, Kiro, OpenCode, Gemini CLI, GitHub Copilot, Augment, Factory and other agents — your coding agent learns when and how to use the CLI for live page fetches. Quickest install: `npx skills add webscraping-ai/webscraping-ai-cli` ([details](#install-the-ai-agent-skill)).

Prefer MCP? The same API is available as a hosted MCP server at `https://mcp.webscraping.ai/mcp` with OAuth login, no API key to copy ([setup](https://webscraping.ai/integrations/mcp-server)). The [open-source MCP server](https://github.com/webscraping-ai/webscraping-ai-mcp-server) is the self-hosted option.

## Install

```bash
npm install -g webscraping-ai-cli
# or run without installing
npx -y webscraping-ai-cli --help
```

Requires Node.js 22 or newer.

The package exposes two executables: `webscraping-ai` (primary) and `wsai` (short alias).

## Authenticate

[Sign up](https://webscraping.ai/) to get an API key — a free
trial, no credit card required. Your key lives in the
[dashboard](https://webscraping.ai/dashboard).

Pick one:

```bash
# 1. Environment variable (simplest in CI)
export WEBSCRAPING_AI_API_KEY=your-key-here

# 2. Persist to ~/.config/webscraping-ai/config.json (chmod 0600)
webscraping-ai auth set your-key-here

# 3. Pass per command
webscraping-ai html https://example.com --api-key your-key-here
```

## Commands

```bash
webscraping-ai html  <url> [flags]         # Full rendered HTML
webscraping-ai text  <url> [flags]         # Page content as Markdown (plain | json | xml)
webscraping-ai selected <url> --selector <css>           # One CSS area
webscraping-ai selected-multiple <url> --selector a --selector b ...
webscraping-ai ask <url> --question "..."  # AI question about the page
webscraping-ai extract <url> --fields '{"title":"...","price":"..."}'
webscraping-ai serp <query> [--gl us] [--hl en] [--page 1]  # Parsed Google results (alias: search)
webscraping-ai serp-locations [query] [--limit 10]          # Names for serp --location
webscraping-ai data <url> [--country us] [--transcript]      # Structured JSON for any public page
webscraping-ai account                     # Remaining credits / quota
```

`serp` (alias `search`) is query-shaped, not URL-shaped: it takes `--engine` (`google`, the default), `--gl` (country), `--hl` (language), `--page` (1-based, 10 results per page), `--pages`, `--location`, `--uule`, `--lat`/`--lon`, `--radius` plus `--api-key`/`--output`/`--pretty`, and none of the scrape flags below. It prints the JSON result (`search_parameters`, `search_information`, `organic_results`, `related_searches`, `pagination`). Billed per results page returned (see https://webscraping.ai/docs#serp); failed searches are not charged. `--page` must be an integer >= 1 (the server checks the upper limit, see https://webscraping.ai/docs#serp); anything else is a usage error (exit 2) before any request. Multi-word queries don't need quoting; `-` reads one query per line from stdin, skipping only blank lines (a leading `#` is kept as part of the query, e.g. `#coffee`). The CLI's `from_cli` analytics flag is sent on `serp` through the SDK's `params` pass-through.

Every search runs from one fixed location: `--location`, `--lat` + `--lon` or `--uule`, otherwise the capital of the `--gl` country, so repeats and later pages are consistent. `--gl` defaults to that location's country.

- `--location <name>`: a canonical name (`Austin,Texas,United States`), a looser one (`Austin, TX`; large cities also match local names, e.g. `Москва`) or a location `id` from `serp-locations`. Sent as given. An unknown name returns a 400 (exit 3, not charged).
- `--uule <value>`: a Google-encoded location (`w+CAIQICI…` or `a+…`).
- `--lat <deg>` / `--lon <deg>`: the search origin in decimal degrees; use both. Negative values work as written (`--lat -33.86`). Anything but a plain decimal number is a usage error (exit 2).
- `--radius <m>`: meters around `--location` or `--lat`/`--lon`.
- `--pages <n>`: fetch consecutive pages, starting at `--page`, as one de-duplicated list; the API may return fewer pages (see `pagination`). `position` then counts through the combined list, each result gets a `page` field and `pagination.pages_returned` says how many pages came back. Billed per page returned.

`--pages` and `--radius` must be integers >= 1 (exit 2 otherwise). Which location flags may be combined, and the upper limits, are checked by the server: a bad combination, a `--page` past the limit or an out-of-range `--radius` is a 400 (not charged), and a `--pages` run past the limit stops early and is billed for the pages returned.

`serp-locations [query]` looks up names for `--location` and prints a JSON array of matching locations, most populous first, each with `id`, `name`, `canonical_name`, `country_code`, `target_type`, `reach` and `gps` (`[longitude, latitude]`). Pass a result's `canonical_name` (or `id`) as `serp --location`. It matches English names (`petersburg`); without a query it returns the most populous locations. `--limit <n>` (integer >= 1, default 10; the server checks the upper limit) caps the list. It is free and needs no API key on the server, but the CLI still sends the configured key like every command. Multi-word queries don't need quoting. There is no stdin mode: a lone `-` is a usage error (exit 2).

`data <url>` returns structured JSON for any public web page. Pass the page's normal URL; the site the page belongs to and the kind of page are detected server-side and echoed in `request_parameters` (`provider`, e.g. `toscrape.com`; `type`, e.g. `product`), next to `parse_status` (`ok`, `parse_failed` or `not_found`) and `data` (shape depends on the site and page kind; `null` when nothing parsed). Both `provider` and `type` are open sets. The CLI never checks the URL itself and sends it exactly as given. Some popular sites have dedicated parsers with fixed fields; for other sites, the first request for a new kind of page also has an AI model learn the page's structure, so it can take up to about 45 seconds, and afterwards pages of that kind on that site return data straight away. `data` uses a fixed 60-second client timeout, which covers that. Priced per request. See [pricing](https://webscraping.ai/docs#data). `parse_failed`/`not_found` results are charged; failed fetches are not.

How the CLI surfaces the non-200 `/data` answers:

- **503 `structure_processing`**: learning the page's structure took longer than the request, or another request is already learning that site. Not charged. The CLI prints the API's message (`We're still processing the data structure of this site. Retry in about 30 seconds; …`) with `(HTTP 503)` and an `error_code: structure_processing` line to stderr and exits 7; the body's `retry_after` (30 seconds) isn't printed. Run the same command again after about 30 seconds; the retry can return data (if learning failed meanwhile, it may learn again or answer the 422 below). In a stdin batch it stops the batch, like any failing item.
- **422 `structure_unavailable`**: no structured data could be found on the page (empty page, login wall, …). Not charged. The CLI prints the error message with `(HTTP 422)` to stderr and exits 7. Use `extract` instead.
- **400**: the API rejected the request (for example an invalid URL). Not charged; exit 3.
- **500 `target_redirect`**: the page redirects to another site (redirects within the same site, such as http→https, `www` or a trailing slash, are followed). The message names the redirect target. Not charged; exit 7.
- **429 `rate_limited`**: too many new kinds of pages started in an hour. Exit 6.
- **500 `timeout`** (the fetch timed out) or **500 `ai_unavailable`** (the AI model is busy): not charged; run the command again. Exit 7.

None of the scrape flags below apply; `data` has its own:

- `--country <code>`: two-letter country code of the proxy used to fetch the page. Without it, `us` is used, though a dedicated parser may use the site's own country. Some dedicated parsers use a fixed route and ignore it.
- `--transcript`: video pages on sites with a dedicated parser only. Also fetch the video's transcript into `data.transcript`. It's null when no matching captions are available. If the transcript fetch itself fails, the whole request fails with a 500 (exit 7) and is not charged.
- `--transcript-language <code>`: with `--transcript`, the caption language to pick, e.g. `en` or `de`. Without it, English is preferred, then the first available track. If the video has no captions in that language, `data.transcript` is null.
- `--param key=value` (repeatable): extra API parameters added after this CLI version, sent as-is. A repeated key, `api_key`, `url`, `from_cli`, `__proto__`, or a key that has its own flag (`country`, `transcript`, `transcript_language` — use the flag) is a usage error (exit 2).
- `--api-key`, `--output`, `--pretty`/`--no-pretty`.

`-` reads one URL per line from stdin (blank and `#` lines skipped). Like every URL command, a batch **stops at the first failing item**: earlier results are already written, the remaining URLs are not requested, and the exit code is that error's. With `-o FILE` the file is truncated when the batch starts, then each result is appended. A blank URL or a bad `--param` is a usage error (exit 2) before any request.

Common flags shared by every scrape command:

| Flag                     | Purpose                                                  |
| ------------------------ | -------------------------------------------------------- |
| `--js` / `--no-js`       | Toggle JavaScript rendering (default: on)                |
| `--proxy TYPE`           | `datacenter` (default), `residential`, `stealth`, `auto` |
| `--country CC`           | Two-letter proxy country code                            |
| `--device TYPE`          | `desktop`, `mobile`, `tablet`                            |
| `--timeout MS`           | Page-retrieval timeout; the API caps larger values       |
| `--js-timeout MS`        | JS rendering time after page load                        |
| `--wait-for CSS`         | CSS selector to wait for                                 |
| `--headers JSON`         | HTTP headers to forward; inline JSON or `@file.json`     |
| `--custom-proxy URL`     | `http://user:pass@host:port`                             |
| `--js-script CODE`       | Custom JS to evaluate on the target page (`html` only)   |
| `--error-on-404`         | Treat 404 responses as errors                            |
| `--error-on-redirect`    | Treat redirects as errors                                |
| `--output FILE`          | Write to FILE instead of stdout                          |
| `--pretty / --no-pretty` | Force pretty / single-line JSON                          |

The current limits for these values are in the [API docs](https://webscraping.ai/docs).

`<url>` may be `-` to read URLs from stdin (one per line; lines starting with `#` are ignored). With `--output FILE`, a stdin batch writes every result to FILE, one after another (the file is truncated once at the start).

`--proxy auto` tries datacenter, then residential, then stealth within one request and bills only the tier that worked (it can't be combined with `--custom-proxy`). It's the simplest choice when a request is blocked on the default tier. See [pricing](https://webscraping.ai/docs) for what each tier costs.

### When a page request fails

Failures on the page commands (`html`, `text`, `selected`, `selected-multiple`, `ask`, `extract`) print the API's message, then the machine-readable `error_code` and, when another configuration is worth trying, the `next_step` flags to retry with:

```text
Error: The target website returned HTTP 403 (Forbidden) through a datacenter proxy: … (HTTP 500)
error_code: target_blocked
next_step: retry with --proxy residential
```

Rerun the same command with those flags added (`without --custom-proxy` means drop that flag). No `next_step` line means other settings won't help. Failed requests are not charged. `serp` and `data` print an `error_code` line when the API sends one, but no `next_step`.

## Install the AI agent skill

With the [skills CLI](https://skills.sh) (works with Claude Code, Codex, Cursor, OpenCode, Gemini CLI, GitHub Copilot and many other agents):

```bash
npx skills add webscraping-ai/webscraping-ai-cli
```

Or with this CLI's own installer:

```bash
# Just for Claude Code
webscraping-ai setup skill --editor claude-code

# All supported editors
webscraping-ai setup skill --all

# List what's supported
webscraping-ai setup list
```

Supported editor ids: `claude-code`, `cursor`, `windsurf`, `kiro`, `opencode`, `gemini`, `copilot`, `augment`, `factory`. Re-run with `--force` to overwrite existing installations.

You can also install the skill as a Claude Code [plugin](https://code.claude.com/docs/en/plugins/overview) from this repository's marketplace (`.claude-plugin/marketplace.json`):

```text
/plugin marketplace add webscraping-ai/webscraping-ai-cli
/plugin install webscraping-ai@webscraping-ai
```

The skill itself is [`plugins/webscraping-ai/skills/webscraping-ai/SKILL.md`](plugins/webscraping-ai/skills/webscraping-ai/SKILL.md). The skill needs the CLI (or `npx`) and an API key; agents that speak MCP can use the hosted server at `https://mcp.webscraping.ai/mcp` instead.

## Exit codes

| Code | Meaning                                                                                  |
| ---- | ---------------------------------------------------------------------------------------- |
| 0    | Success                                                                                  |
| 2    | Usage error (commander)                                                                  |
| 3    | 400 Bad Request from the API                                                             |
| 4    | 403 Authentication error                                                                 |
| 5    | 402 Payment Required (out of credits)                                                    |
| 6    | 429 Rate limit                                                                           |
| 7    | 500 Server error (or wrapped target-page error, or another API error status such as 422) |
| 8    | Timeout (504 or local AbortController)                                                   |
| 9    | Connection / DNS failure                                                                 |
| 1    | Anything else                                                                            |

Scripts can branch on these without parsing stderr.

## Examples

```bash
# Fast static fetch
webscraping-ai html https://example.com --no-js

# Residential proxy from Germany, wait for a selector
webscraping-ai html https://geo.example.com \
  --proxy residential --country de --wait-for '.product-card'

# Pipe URLs through extract
cat urls.txt | webscraping-ai extract - \
  --fields '{"title":"Product title","price":"Current price"}' \
  --output products.ndjson

# Google results for a query, page 2, from Germany in German
webscraping-ai serp coffee machines --gl de --hl de --page 2

# Two pages of results as searched from Austin, TX
webscraping-ai serp coffee machines --location 'Austin, TX' --pages 2

# Find the location name to use, then search from it
webscraping-ai serp-locations austin --limit 3 | jq -r '.[0].canonical_name'
webscraping-ai serp pizza --location 'Austin,Texas,United States'

# Search from coordinates (Sydney) within 1 km
webscraping-ai serp cafe --lat -33.8688 --lon 151.2093 --radius 1000

# Just the organic result links
webscraping-ai search "best espresso grinder" | jq -r '.organic_results[].link'

# Structured data for any public page
# -> {"request_parameters": {"url": "...", "provider": "toscrape.com", "type": "book"},
#     "parse_status": "ok", "data": {"title": "A Light in the Attic", "price": 51.77, "currency": "£", ...}}
webscraping-ai data 'https://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html' | jq '.data.title'

# Structured data for a list of page URLs, one JSON result per line
cat page-urls.txt | webscraping-ai data - --no-pretty -o pages.ndjson

# Headers from a file
webscraping-ai html https://example.com --headers @./headers.json
```

## Links

- [WebScraping.AI](https://webscraping.ai) — features, pricing, signup
- [API documentation](https://webscraping.ai/docs)
- [Dashboard](https://webscraping.ai/dashboard) — API key, usage, request builder
- Other official clients: [Python](https://github.com/webscraping-ai/webscraping-ai-python) · [JavaScript](https://github.com/webscraping-ai/webscraping-ai-js) · [Ruby](https://github.com/webscraping-ai/webscraping-ai-ruby) · [PHP](https://github.com/webscraping-ai/webscraping-ai-php) · [Go](https://github.com/webscraping-ai/webscraping-ai-go) · [Java](https://github.com/webscraping-ai/webscraping-ai-java) · [.NET](https://github.com/webscraping-ai/webscraping-ai-dotnet) · [MCP server](https://github.com/webscraping-ai/webscraping-ai-mcp-server) · [n8n node](https://github.com/webscraping-ai/webscraping-ai-n8n)
- Support: [support@webscraping.ai](mailto:support@webscraping.ai)

## License

[MIT](./LICENSE) — © WebScraping.AI
