# ত্রিভুজ (Trivuz)

SSC and HSC MCQ practice platform. English UI; question content can be Bangla or English.

## Run

    npm install
    npm run dev

`.env.production` holds only public Supabase values. For local development copy `.env.example` to `.env.local`.

## Check

    npm run typecheck && npm test && npm run build

## Database

SQL lives in `supabase/migrations`. Students never read the question tables; all practice goes through
database functions that check ownership, hide answer keys and score on the server.

## Make an admin

Sign up in the app, then run in the Supabase SQL editor:

    update public.profiles set role = 'admin'
    where id = (select id from auth.users where email = 'you@example.com');

## Status

Done: email accounts, subject/chapter/topic management, JSON question import with validation and duplicate
detection, question editing with versions, QBank test builder, tutor and timed modes, results, bookmarks.

Not done yet: subtopics, images, onboarding (class and group), formal exams and public tests, revision
schedule, XP, analytics, competition, offline, rate limits beyond test creation.

Difference from the first plan: the app talks to Supabase from the browser (session in local storage, not
HTTP-only cookies) and scoring lives in Postgres functions.
