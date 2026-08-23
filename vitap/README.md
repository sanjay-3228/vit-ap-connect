# VIT-AP Connect

A campus-only, privacy-focused student connection app for VIT-AP.

## Canonical URL

`https://vitap.connect/student`

The `/student` route is the primary student experience. `/` and the legacy `/find` route redirect to `/student`.

## Stack

- Next.js 16 + React 19 + TypeScript
- Tailwind CSS
- Supabase PostgreSQL
- Vercel
- `next-themes` for persistent light/dark mode

## Product flow

1. Student enters a display name.
2. Browser requests GPS permission.
3. Server calculates the distance to the configured VIT-AP campus point.
4. Only an eligibility boolean is stored; exact coordinates are not persisted.
5. Eligible users enter an atomic matchmaking queue.
6. A matched pair gets a private server-authorized chat.
7. Users can report/block/end a connection.

## Security model

- Session is an HTTP-only, Secure, SameSite cookie.
- Geofence is recalculated server-side.
- Exact coordinates and exact distance are never stored or shown.
- Chat is fetched and sent only through authorized server routes.
- Every chat request verifies the current session is a participant in the match.
- Supabase `anon` and `authenticated` roles have no direct table access.
- Matchmaking uses a PostgreSQL function with row locking to prevent double matches.
- Database-backed rate limits protect match requests, messages, and admin login attempts.
- Rate-limit consumption is serialized per bucket in PostgreSQL.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` to browser code.

## Deployment

See `DEPLOYMENT.md` for the complete Supabase → GitHub → Vercel → custom-domain process.
## Matching configuration

The client and server enforce a minimum five-minute matchmaking window. If `WAITING_TIMEOUT_MS` is set in Vercel to a smaller value, it is ignored and the app still waits five minutes. Match status polling does not consume match-attempt rate-limit slots.

If the database rate-limit RPC is unavailable or out of sync, the app logs the condition and allows the matching request instead of incorrectly showing a false `Too many attempts` error.
