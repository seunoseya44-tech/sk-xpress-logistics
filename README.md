# Sk Xpress Logistics

Mobile app + web admin for SK Xpress Logistics, built with Expo (SDK 58) and Supabase.
Built by Senux.

| Who | What they can do |
|---|---|
| Customer | Book delivery · Purchase bike · Track parcels · Pay online |
| Bike holder (customer with a plan) | Pay weekly remittance · Pay hire purchase · See balance and history |
| Dispatch rider | See assigned jobs · Share live location · Update status · Proof-of-delivery photo |
| Admin (web or phone) | Assign riders · Manage bike plans & dues · Record cash payments · Bike catalogue · Users · Pricing |
| Anyone | Track a parcel at `/track` without logging in |

## Architecture

```
Expo app (Android / iOS / web)  ──►  Supabase (client-owned, free tier)
  src/app/(customer)  customer            Postgres + row level security
  src/app/rider       dispatch riders     Auth (phone + password, no SMS cost)
  src/app/admin       admin dashboard     Realtime (rider location, job updates)
  src/app/track       public tracking     Storage (bike photos, delivery proofs)
                                          Edge functions (Paystack, admin user creation)
                                          pg_cron (creates remittance / HP dues daily)
                                     ──►  Paystack (card, transfer, USSD)
GitHub: code · Actions deploy web admin to Pages · Releases host the Android APK · keep-alive ping
```

Money is never decided by the app: prices come from the database (`quote_delivery`, bike price, due amount),
Paystack checkout is created by the `paystack-init` edge function, and a payment only counts after
Paystack confirms it (`paystack-webhook` / `paystack-verify` → `confirm_payment`).

### Folder map

```
src/app/            screens (Expo Router)
src/components/     ui.tsx design system, status timeline, role guard
src/lib/            supabase client, auth, payments, formatting, types
src/theme/          brand colours, spacing, type scale  ← change branding here
assets/brand/       logo files (wordmark, full, mark)
supabase/migrations schema, RLS policies, functions, cron
supabase/functions  paystack-init, paystack-verify, paystack-webhook, admin-create-user, admin-reset-password
.github/workflows   deploy-web (GitHub Pages), supabase-keepalive
```

## 1. Set up Supabase (once, ~15 minutes)

Create the project **in the client's own Supabase account** so they own their data.

1. supabase.com → New project (region: closest to Nigeria, e.g. `eu-west`).
2. **Authentication → Providers → Email**: turn **off** "Confirm email".
   (Logins are phone + password; the phone is mapped to an internal email alias, so no SMS fees.)
3. Install the CLI and link the project:
   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR-PROJECT-REF
   npx supabase db push                      # creates tables, policies, cron job
   ```
   Optional: paste `supabase/seed.sql` into the Supabase SQL editor for starter areas and rates.
4. Edge function secrets (Paystack Dashboard → Settings → API Keys):
   ```bash
   npx supabase secrets set PAYSTACK_SECRET_KEY=sk_test_xxx
   npx supabase functions deploy paystack-init
   npx supabase functions deploy paystack-verify
   npx supabase functions deploy admin-create-user
   npx supabase functions deploy admin-reset-password
   npx supabase functions deploy paystack-webhook --no-verify-jwt
   ```
5. Paystack Dashboard → Settings → API Keys & Webhooks → Webhook URL:
   `https://YOUR-PROJECT-REF.supabase.co/functions/v1/paystack-webhook`
6. Create the first admin: sign up in the app, then in the SQL editor run
   `update profiles set role = 'admin' where phone = '2348031234567';`
   After that, admins create riders and bike holders from **Admin → Users**.

## 2. Run the app

```bash
cp .env.example .env          # fill in Supabase URL + anon key
npm install
npx expo start                # press a (Android), i (iOS) or w (web)
```

Camera and location work in Expo Go for development. For release builds use EAS:

```bash
npx eas-cli@latest build --platform android --profile preview   # APK to share / attach to GitHub Releases
npx eas-cli@latest build --platform android --profile production # Play Store bundle
npx eas-cli@latest build --platform ios --profile production     # needs Apple Developer account
```

## 3. Publish the admin dashboard (GitHub Pages, free)

1. Push this folder to a GitHub repo.
2. Repo → Settings → Secrets → Actions: add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
3. Repo → Settings → Pages → Source: **GitHub Actions**.
4. Every push to `main` deploys to https://admin.skxpress.com.ng (custom domain set in
   repo Settings → Pages; DNS: CNAME `admin` → `seunoseya44-tech.github.io`).
   - https://track.skxpress.com.ng is a cPanel 301 wildcard redirect to `https://admin.skxpress.com.ng/track/`,
     so `track.skxpress.com.ng/<CODE>` opens that parcel.
   - The site is served from the domain root, so `app.json` has no `experiments.baseUrl`.

The `supabase-keepalive` workflow pings the database every 3 days so the free project never pauses.

## Day-to-day admin flows

- **New rider on remittance / hire purchase**: Admin → Users → Add user (role: customer) → Admin → Bike plans → New plan.
  Dues are created automatically each week/month; the holder pays from the app or you **Record cash** on the plan.
- **New dispatch rider**: Admin → Users → Add user (role: rider). Assign them from any pending delivery.
- **Prices**: Admin → Pricing & settings (areas, rates between areas, size surcharges, support phone/WhatsApp).

## Checks

```bash
npm run typecheck
npx expo lint
npx expo-doctor
```

## Known limits / next steps

- Rider location is shared while the app is open (foreground). Background tracking needs a dev build + `expo-task-manager`.
- Tracking shows a status timeline and "rider last seen"; an in-app map (react-native-maps) can be added next.
- Push notifications (job assigned, payment due) are not wired yet; `profiles.push_token` is ready for them.
- Paystack receipts are not emailed to phone-only users (their login email is an internal alias).
