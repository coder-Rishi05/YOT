import { homedir } from 'node:os';
import { join } from 'node:path';

/**
 * Validates that an external URL uses an allowed web scheme (`http:` or `https:`).
 */
export function validateExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid URL: "${raw}"`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Disallowed URL scheme "${parsed.protocol}". Only http and https are allowed.`);
  }

  return parsed.toString();
}

/**
 * Expands a leading `~` or `~/` / `~\` to the user's home directory.
 */
export function expandHomePath(target: string, homeDir: string = homedir()): string {
  const trimmed = target.trim();
  if (trimmed === '~') {
    return homeDir;
  }
  if (trimmed.startsWith('~/') || trimmed.startsWith('~\\')) {
    return join(homeDir, trimmed.slice(2));
  }
  return trimmed;
}

/**
 * Splits a command string into argv tokens respecting single and double quotes.
 */
export function splitCommandTokens(commandLine: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  let escaping = false;

  for (const ch of commandLine.trim()) {
    if (escaping) {
      current += ch;
      escaping = false;
      continue;
    }

    if (ch === '\\' && quote !== "'") {
      // Preserve Windows path backslashes unless escaping a quote.
      current += ch;
      continue;
    }

    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }

    if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      continue;
    }

    current += ch;
  }

  if (current.length > 0) {
    tokens.push(current);
  }

  return tokens;
}
