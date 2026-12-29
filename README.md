# COCI VIBES

Independent-artist release intake and management website. The public site is designed for GitHub Pages; Supabase provides authentication, database records and private media storage.

## Current capabilities
- Artist registration and sign-in through Supabase Auth.
- Artist release submission with private audio/artwork uploads.
- Release status dashboard and admin review interface.
- Royalty statement display for imported/verified statements.
- Plan information and a payment integration foundation.
- Mobile-friendly static pages.

## 1. Configure Supabase
1. Open your Supabase project: https://supabase.com/dashboard/project/gmctwttzaehfhfvejlzw
2. Open SQL Editor.
3. Run the complete script in `supabase/schema.sql`.
4. In Authentication > URL Configuration, add your published GitHub Pages URL to Site URL and Redirect URLs.
5. Register your own artist account on the site.
6. In SQL Editor, promote only your own account to admin using the final commented SQL statement in `supabase/schema.sql`, replacing the email.
7. Keep the `release-assets` bucket private. The schema creates it and its access policies.

The browser key in `supabase-config.js` must be a Supabase publishable/anon key only. Never put a service-role key, database password, Flutterwave secret key, or distribution-provider secret in website JavaScript.

## 2. Publish with GitHub Pages
In GitHub, open Settings > Pages. Choose Deploy from a branch, select `main` and `/(root)`, then save. The site URL will appear in the Pages panel. Add that URL to Supabase Auth redirect settings.

## 3. Payments
The Starter/Pro/Label prices currently shown are proposals. Checkout is not live until a trusted server-side payment function is deployed, Flutterwave credentials are stored as server secrets, webhook signatures are verified, and a successful payment is reconciled against the order in the database. Do not accept payment confirmation from a browser redirect alone. Do not put Flutterwave secret credentials in this repository.

Deploy the payment functions from this repository with the Supabase CLI: `supabase functions deploy create-checkout` and `supabase functions deploy flutterwave-webhook --no-verify-jwt`. Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `FLW_SECRET_KEY`, and `SITE_URL` using Supabase Function Secrets. Configure the Flutterwave webhook URL to point to `/functions/v1/flutterwave-webhook`. Test using Flutterwave test credentials before switching to live credentials. The payment return page is informational; only the verified webhook marks an order successful.

## 4. Music distribution
A submitted release is an intake request for COCI VIBES review. Selecting Spotify, Apple Music, YouTube Music, TikTok, Amazon Music or Deezer does NOT deliver the music to those services. Actual delivery requires a contracted/approved distributor or a platform delivery API, provider credentials, metadata validation, and a server-side delivery integration. No provider is connected in this repository yet; the site must not claim a release has gone live until provider confirmation is received.

## 5. Royalties
The royalty area displays statements imported by an authorized administrator or future provider integration. It does not estimate streaming income and does not itself collect royalties. Amounts should be entered only from verified provider statements.

## 6. Security checklist
- Enable email confirmation and use strong passwords.
- Keep Supabase RLS enabled; do not disable policies to make a page work.
- Never expose service-role or payment secrets in GitHub.
- Give admin role only to trusted administrators.
- Set storage size limits appropriate to your operating budget.
- Test a second ordinary artist account to confirm it cannot view another artist's releases or files.
