import { MIN_NAME_LENGTH, MAX_NAME_LENGTH, MAX_MESSAGE_LENGTH } from './config'

/**
 * Strip HTML tags / angle brackets and control characters to prevent
 * stored XSS and script injection. We keep it plain text only.
 */
export function sanitizeText(input: string): string {
  return input
    .replace(/<[^>]*>/g, '') // strip any tag-like content
    .replace(/[<>]/g, '') // strip stray angle brackets
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, '') // strip control chars
    .trim()
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string }

export function validateName(raw: unknown): ValidationResult<string> {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Please enter your name.' }
  }
  const name = sanitizeText(raw)
  if (name.length < MIN_NAME_LENGTH) {
    return { ok: false, error: `Name must be at least ${MIN_NAME_LENGTH} characters.` }
  }
  if (name.length > MAX_NAME_LENGTH) {
    return { ok: false, error: `Name must be ${MAX_NAME_LENGTH} characters or fewer.` }
  }
  // Reject names that are only symbols/whitespace-ish after sanitizing.
  if (!/[\p{L}\p{N}]/u.test(name)) {
    return { ok: false, error: 'Please enter a valid name.' }
  }
  return { ok: true, value: name }
}

// A small, deliberately-limited profanity list for basic filtering.
const PROFANITY = [
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'dick',
  'cunt',
  'slut',
  'whore',
]

export function containsProfanity(text: string): boolean {
  const lower = text.toLowerCase()
  return PROFANITY.some((word) => lower.includes(word))
}

export function maskProfanity(text: string): string {
  let out = text
  for (const word of PROFANITY) {
    const re = new RegExp(word, 'gi')
    out = out.replace(re, '*'.repeat(word.length))
  }
  return out
}

export function validateMessage(raw: unknown): ValidationResult<string> {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Empty message.' }
  }
  const message = sanitizeText(raw)
  if (message.length === 0) {
    return { ok: false, error: 'Message cannot be empty.' }
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return {
      ok: false,
      error: `Messages are limited to ${MAX_MESSAGE_LENGTH} characters.`,
    }
  }
  return { ok: true, value: maskProfanity(message) }
}

export function isUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  )
}
