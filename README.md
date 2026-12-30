# ত্রিভুজ (Trivuz)

SSC and HSC MCQ practice platform. English UI; question content can be Bangla or English.

## Structure

    app/       routes only, one line each
    shell/     frame, bottom navigation, tab registry
    modules/   one folder per feature (home, practice, history, session, revise, progress, me, admin)
    ui/        shared display components
    lib/       data access and pure logic
    supabase/  migrations
    docs/      ROADMAP.md, FEATURES.md, BLUEPRINT.txt, DEVLOG.md

A push to `main` deploys to production.

## Run locally

    npm install
    npm run dev

`.env.production` currently contains only public Supabase configuration. For local development, copy `.env.example` to `.env.local`.

## Check

    npm run typecheck && npm test && npm run build

## Deploy to Cloudflare Workers

This repository uses the OpenNext Cloudflare adapter to run the existing Next.js application on Cloudflare Workers.

### GitHub Actions deployment

The workflow at `.github/workflows/deploy-cloudflare.yml` runs type-checks, tests, and a Cloudflare-compatible build on pull requests. A push to `main` (or a manual workflow dispatch) also deploys the Worker.

Before enabling production deployment, add these GitHub repository settings:

- **Secret** `CLOUDFLARE_API_TOKEN`: a Cloudflare API token permitted to deploy Workers for the target account.
- **Variable** `CLOUDFLARE_ACCOUNT_ID`: the Cloudflare account ID.

The current public Supabase URL and publishable key are read from `.env.production` at build time. They are public client configuration, not service credentials. Never put a Supabase `service_role` key in this application or in a `NEXT_PUBLIC_` variable.

After the first successful deployment, the application will be available at `https://trivuz.<your-workers-subdomain>.workers.dev`. You can attach a custom domain from the Cloudflare Workers dashboard.

### Local Cloudflare preview

Install the deployment tooling without changing the application's dependency manifest:

    npm install --no-save --package-lock=false @opennextjs/cloudflare@1.21.2 wrangler@4.176.2
    npx opennextjs-cloudflare build
    npx opennextjs-cloudflare preview

## Database

SQL lives in `supabase/migrations`. Students never read the question tables; all practice goes through database functions that check ownership, hide answer keys and score on the server.

## Make an admin

Sign up in the app, then run in the Supabase SQL editor:

    update public.profiles set role = 'admin'
    where id = (select id from auth.users where email = 'you@example.com');

Other staff roles are given in the app: Admin panel, Users and roles.

## Status

See [docs/ROADMAP.md](docs/ROADMAP.md).

The app talks to Supabase from the browser (session in local storage) and scoring lives in Postgres functions.

## Public pages

`/welcome` (landing), `/login` and `/register` live in `modules/public/`, with styles in `app/public.css` and art in `public/brand/`. Signed-out visitors to `/` see `/welcome`; other private pages still send them to `/login`. The numbers and names on the landing page are labelled examples.

Built but hidden, in `lib/flags.ts`: Google sign-in (needs the provider enabled in Supabase and `handle_new_user` to read `full_name`), Terms and Privacy pages (need the text in `modules/public/Legal.tsx`), institution search (needs a list and a table), and social links (`SOCIAL`).
