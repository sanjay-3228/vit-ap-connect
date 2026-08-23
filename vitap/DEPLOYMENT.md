# VIT-AP Connect — Production Deployment

## Canonical student URL

`https://vitap.connect/student`

The application now uses `/student` as the canonical student experience. `/` and `/find` redirect to `/student`.

## 1. Supabase

1. Create a Supabase project.
2. Open **SQL Editor**.
3. Run the current `supabase/schema.sql`. If the database already exists, run the current file again so the rate-limit RPC is updated too.
4. Obtain the project URL and service-role key from Supabase project settings.

The service-role key must never be committed to GitHub or exposed through a `NEXT_PUBLIC_*` variable.

## 2. Vercel environment variables

Set these in **Project Settings → Environment Variables** for Production, Preview and Development as appropriate. Vercel applies changed environment variables to new deployments, so redeploy after changing them.

Required:

```text
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
VIT_AP_LATITUDE=16.4946994
VIT_AP_LONGITUDE=80.4992103
MATCH_RADIUS_KM=4
MAX_ACCEPTABLE_ACCURACY_M=2000
ADMIN_PASSWORD=<long-random-password>
```

Optional tuning values are documented in `.env.example`.

## 3. Deploy

Import the repository into Vercel. Vercel will detect the Next.js application.

Build command:

```text
pnpm build
```

or use the package manager detected by Vercel from the lockfile.

## 4. Custom domain

In Vercel open **Project Settings → Domains** and add `vitap.connect`. Configure the DNS records Vercel provides at your domain registrar. Once the domain is verified, the student app is available at:

`https://vitap.connect/student`

The code cannot register or control the domain itself; the domain must be owned/controlled by the deployer.

## 5. Production test

Test with two separate phones/browsers:

- Student A enters a name and allows GPS.
- Student B enters a name and allows GPS.
- Both must be within the configured 4 km radius.
- They should match once.
- Each should see only the other student's display name.
- Send messages from both sides.
- Verify a third session cannot access either chat.
- End the match and verify messages cannot be sent afterward.
- Test report/block.
- Test outside-radius behavior.
- Test denied GPS permission.

## Security notes

- Exact coordinates are not stored.
- The server performs the geofence calculation.
- Chat access is authorized server-side against the match participants.
- Direct browser access to Supabase tables is revoked for `anon` and `authenticated` roles.
- Matchmaking is performed atomically by PostgreSQL with row locking.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser.
