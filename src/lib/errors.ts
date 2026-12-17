/**
 * Exit-code mapping for SDK errors.
 *
 * The SDK throws typed subclasses of `WebScrapingAIError`. Map each to a
 * stable exit code so shell scripts can branch on the failure mode without
 * parsing stderr.
 */

import {
  APIConnectionError,
  APIError,
  APITimeoutError,
  AuthenticationError,
  BadRequestError,
  GatewayTimeoutError,
  PaymentRequiredError,
  RateLimitError,
  ServerError,
  WebScrapingAIError,
} from 'webscraping-ai';

import { redactSecrets } from './redact.js';

export const EXIT_CODES = {
  ok: 0,
  generic: 1,
  usage: 2,
  badRequest: 3,
  auth: 4,
  paymentRequired: 5,
  rateLimit: 6,
  serverError: 7,
  timeout: 8,
  connection: 9,
} as const;

export function exitCodeFor(err: unknown): number {
  if (err instanceof BadRequestError) return EXIT_CODES.badRequest;
  if (err instanceof AuthenticationError) return EXIT_CODES.auth;
  if (err instanceof PaymentRequiredError) return EXIT_CODES.paymentRequired;
  if (err instanceof RateLimitError) return EXIT_CODES.rateLimit;
  if (err instanceof ServerError) return EXIT_CODES.serverError;
  if (err instanceof GatewayTimeoutError) return EXIT_CODES.timeout;
  if (err instanceof APITimeoutError) return EXIT_CODES.timeout;
  if (err instanceof APIConnectionError) return EXIT_CODES.connection;
  if (err instanceof APIError) return EXIT_CODES.serverError;
  if (err instanceof WebScrapingAIError) return EXIT_CODES.generic;
  return EXIT_CODES.generic;
}

/**
 * Human-readable one-liner for stderr. Always redacted: the API key and any
 * `api_key=...` pattern are replaced, since error bodies can echo the URL.
 */
export function formatError(err: unknown): string {
  return redactSecrets(rawMessage(err));
}

function rawMessage(err: unknown): string {
  if (err instanceof APIError) {
    const parts = [err.message];
    if (err.status) parts.push(`(HTTP ${err.status})`);
    return [parts.join(' '), ...errorDetails(err.responseBody)].join('\n');
  }
  if (err instanceof Error) return err.message;
  return String(err);
}

/**
 * Extra stderr lines for the structured error body the scraping endpoints
 * return: `error_code` (machine-readable failure class) and `next_step`
 * (parameters worth retrying with). `next_step.params` is rendered as CLI
 * flags so an agent or a person can rerun the command as suggested. The
 * credit cost in `next_step.cost` is left out; the API's message already
 * states it when relevant, and prices belong to the server.
 */
export function errorDetails(responseBody: string | null | undefined): string[] {
  const body = parseObject(responseBody);
  if (!body) return [];
  const lines: string[] = [];
  if (typeof body.error_code === 'string' && body.error_code) {
    lines.push(`error_code: ${body.error_code}`);
  }
  const next = isObject(body.next_step) ? body.next_step : null;
  if (next) {
    const add = isObject(next.params)
      ? Object.entries(next.params).flatMap(([k, v]) => paramToFlag(k, v))
      : [];
    const remove = Array.isArray(next.remove)
      ? next.remove.filter((k): k is string => typeof k === 'string').map(flagName)
      : [];
    const steps: string[] = [];
    if (remove.length) steps.push(`without ${remove.join(' ')}`);
    if (add.length) steps.push(`with ${add.join(' ')}`);
    if (steps.length) lines.push(`next_step: retry ${steps.join(', ')}`);
  }
  return lines;
}

function paramToFlag(key: string, value: unknown): string[] {
  if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
    return [];
  }
  const v = String(value);
  // `js` is a boolean switch on the CLI (`--js` / `--no-js`).
  if (key === 'js' && (v === 'true' || v === 'false')) return [v === 'true' ? '--js' : '--no-js'];
  return [`${flagName(key)} ${shellQuote(v)}`];
}

function flagName(param: string): string {
  return `--${param.replace(/_/g, '-')}`;
}

function shellQuote(value: string): string {
  if (/^[A-Za-z0-9_.,:/@=+-]+$/.test(value)) return value;
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function parseObject(text: string | null | undefined): Record<string, unknown> | null {
  if (!text) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    return isObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
