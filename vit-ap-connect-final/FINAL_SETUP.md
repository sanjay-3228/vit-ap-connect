# VIT-AP Connect final build

This package includes the light/dark theme implementation and the backend fixes made during the review.

## Local run

From the `vitap` folder:

```powershell
npm.cmd install
npm.cmd run dev
```

Then open `http://localhost:3000/student`.

## Supabase

Run the current `vitap/supabase/schema.sql` in the Supabase SQL Editor. If an existing database is already in use, run the current file again so the rate-limit RPC is installed/updated.

Required server environment variables are documented in `vitap/.env.example` and `vitap/DEPLOYMENT.md`.

## Theme

Light/dark mode is available in the student flow, chat, landing components, and admin pages. The preference persists in the browser.
