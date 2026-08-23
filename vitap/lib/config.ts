/**
 * Central configuration. All tunable values are driven by environment
 * variables with sensible defaults so the app works out of the box and
 * can be reconfigured on Vercel without code changes.
 *
 * NOTE: These are read on the SERVER. Do not import location secrets into
 * client components. Only `PUBLIC_CONFIG` below is safe for the client.
 */

function num(value: string | undefined, fallback: number): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

// VIT-AP campus coordinates (Amaravati, Andhra Pradesh) as defaults.
export const VIT_AP_LATITUDE = num(process.env.VIT_AP_LATITUDE, 16.4946994)
export const VIT_AP_LONGITUDE = num(process.env.VIT_AP_LONGITUDE, 80.4992103)

// Eligibility radius in kilometers.
export const MATCH_RADIUS_KM = num(process.env.MATCH_RADIUS_KM, 4)

// If reported GPS accuracy (meters) is worse than this, ask the user to retry
// instead of accepting/rejecting on unreliable data.
export const MAX_ACCEPTABLE_ACCURACY_M = num(
  process.env.MAX_ACCEPTABLE_ACCURACY_M,
  2000,
)

// Waiting timeout in milliseconds before we give up finding a match.
const DEFAULT_WAITING_TIMEOUT_MS = 5 * 60 * 1000
// Never allow a deployment environment variable to accidentally turn the
// matchmaking screen into a 1-2 second timeout. Five minutes is the minimum.
export const WAITING_TIMEOUT_MS = Math.max(
  DEFAULT_WAITING_TIMEOUT_MS,
  num(process.env.WAITING_TIMEOUT_MS, DEFAULT_WAITING_TIMEOUT_MS),
)

// A user is considered inactive/expired after this long without a heartbeat.
export const SESSION_TTL_MS = num(process.env.SESSION_TTL_MS, 30 * 60 * 1000)

// Rate limiting.
export const MAX_MATCH_REQUESTS_PER_HOUR = Math.max(
  30,
  num(process.env.MAX_MATCH_REQUESTS_PER_HOUR, 30),
)
export const MAX_MESSAGES_PER_MINUTE = num(process.env.MAX_MESSAGES_PER_MINUTE, 20)

// Chat message constraints.
export const MAX_MESSAGE_LENGTH = num(process.env.MAX_MESSAGE_LENGTH, 500)

// Name constraints.
export const MIN_NAME_LENGTH = 2
export const MAX_NAME_LENGTH = 50

// Values that are safe to expose to the browser.
export const PUBLIC_CONFIG = {
  matchRadiusKm: MATCH_RADIUS_KM,
  maxMessageLength: MAX_MESSAGE_LENGTH,
  waitingTimeoutMs: WAITING_TIMEOUT_MS,
} as const
