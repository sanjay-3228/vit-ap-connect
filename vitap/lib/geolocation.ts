import {
  VIT_AP_LATITUDE,
  VIT_AP_LONGITUDE,
  MATCH_RADIUS_KM,
  MAX_ACCEPTABLE_ACCURACY_M,
} from './config'

const EARTH_RADIUS_KM = 6371

function toRad(deg: number): number {
  return (deg * Math.PI) / 180
}

/**
 * Great-circle distance between two lat/lng points using the Haversine formula.
 * Returns kilometers.
 *
 *   a = sin²(Δφ/2) + cos(φ1)·cos(φ2)·sin²(Δλ/2)
 *   c = 2·atan2(√a, √(1−a))
 *   d = R·c
 */
export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const φ1 = toRad(lat1)
  const φ2 = toRad(lat2)

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return EARTH_RADIUS_KM * c
}

/** Basic sanity check on coordinates. */
export function isValidCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    // reject the null island / obviously-bogus 0,0
    !(lat === 0 && lng === 0)
  )
}

export type EligibilityResult =
  | { ok: true; eligible: boolean }
  | { ok: false; reason: 'invalid' | 'inaccurate' }

/**
 * Server-side eligibility verification. Never trust a client-supplied
 * "isWithin4Km" flag — always recompute here from raw coordinates.
 *
 * We intentionally return only a boolean (eligible or not). The exact
 * distance is NOT returned to the client to avoid leaking how far a user
 * is from campus.
 */
export function verifyEligibility(
  lat: number,
  lng: number,
  accuracyMeters?: number,
): EligibilityResult {
  if (!isValidCoordinate(lat, lng)) {
    return { ok: false, reason: 'invalid' }
  }

  // If GPS accuracy is very poor, don't make a decision on bad data.
  if (
    typeof accuracyMeters === 'number' &&
    Number.isFinite(accuracyMeters) &&
    accuracyMeters > MAX_ACCEPTABLE_ACCURACY_M
  ) {
    return { ok: false, reason: 'inaccurate' }
  }

  const distance = haversineKm(lat, lng, VIT_AP_LATITUDE, VIT_AP_LONGITUDE)
  return { ok: true, eligible: distance <= MATCH_RADIUS_KM }
}
