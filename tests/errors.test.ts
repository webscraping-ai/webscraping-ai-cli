import { afterEach, describe, expect, it, vi } from 'vitest';

import { APIError, ServerError } from 'webscraping-ai';

import { errorDetails, formatError } from '../src/lib/errors.js';
import { clearSecrets, registerSecret } from '../src/lib/redact.js';
import { createClient } from '../src/lib/sdk.js';

afterEach(() => {
  vi.unstubAllGlobals();
  clearSecrets();
});

// The example 500 body from public/openapi.yml (scraping endpoints).
const BLOCKED = {
  message:
    'The target website returned HTTP 403 (Forbidden) through a datacenter proxy. Retry with proxy=residential. Failed requests are not billed.',
  error_code: 'target_blocked',
  status_code: 403,
  status_message: 'Forbidden',
  body: '<html><body>Access denied</body></html>',
  request_parameters: { proxy: 'datacenter', js: false },
  next_step: {
    params: { proxy: 'residential' },
    cost: 10,
    message: 'Retry with proxy=residential.',
  },
};

describe('errorDetails', () => {
  it('prints error_code and next_step params as CLI flags', () => {
    expect(errorDetails(JSON.stringify(BLOCKED))).toEqual([
      'error_code: target_blocked',
      'next_step: retry with --proxy residential',
    ]);
  });

  it('renders js as a switch, snake_case params as kebab flags, and remove', () => {
    const body = {
      error_code: 'target_challenge',
      next_step: {
        params: { proxy: 'stealth', js: 'true', js_timeout: '5000', wait_for: '.a b' },
        remove: ['custom_proxy'],
      },
    };
    expect(errorDetails(JSON.stringify(body))).toEqual([
      'error_code: target_challenge',
      "next_step: retry without --custom-proxy, with --proxy stealth --js --js-timeout 5000 --wait-for '.a b'",
    ]);
    expect(errorDetails(JSON.stringify({ next_step: { params: { js: 'false' } } }))).toEqual([
      'next_step: retry with --no-js',
    ]);
  });

  it('never prints the cost', () => {
    expect(errorDetails(JSON.stringify(BLOCKED)).join('\n')).not.toContain('10');
  });

  it('shell-quotes values with single quotes', () => {
    const body = { next_step: { params: { wait_for: "it's" } } };
    expect(errorDetails(JSON.stringify(body))).toEqual([
      "next_step: retry with --wait-for 'it'\\''s'",
    ]);
  });

  it('returns nothing for non-JSON, arrays, or bodies without the fields', () => {
    expect(errorDetails(null)).toEqual([]);
    expect(errorDetails('<html>502</html>')).toEqual([]);
    expect(errorDetails('[1,2]')).toEqual([]);
    expect(errorDetails('{"message":"x"}')).toEqual([]);
    expect(errorDetails('{"error_code":"timeout"}')).toEqual(['error_code: timeout']);
    expect(errorDetails('{"next_step":{"params":{}}}')).toEqual([]);
  });
});

describe('formatError with a structured body (real SDK, stubbed fetch)', () => {
  it('appends error_code and next_step under the message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify(BLOCKED), {
            status: 500,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    );
    const err = await createClient({ apiKey: 'test-key-0123456789' })
      .html({ url: 'https://example.com/' })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ServerError);
    expect(formatError(err)).toBe(
      `${BLOCKED.message} (HTTP 500)\nerror_code: target_blocked\nnext_step: retry with --proxy residential`,
    );
  });

  it('redacts the key from the extra lines too', () => {
    registerSecret('secret-key-123');
    const body = {
      message: 'x',
      error_code: 'e',
      next_step: { params: { url: 'secret-key-123' } },
    };
    const err = new APIError({ message: 'x', status: 500, responseBody: JSON.stringify(body) });
    expect(formatError(err)).not.toContain('secret-key-123');
  });
});
