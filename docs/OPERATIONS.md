# Running Trivuz

## Releasing
1. Work on a branch and open a pull request. The check must pass: types, tests, build, smoke test.
2. Database changes are applied to Supabase first, as a new file in `supabase/migrations`. Keep them additive (new tables and columns), so the old app still works while the new one deploys.
3. Merging into `main` deploys to Cloudflare.

## Release checklist
- [ ] `npm run typecheck` and `npm test` pass
- [ ] `node e2e/smoke.cjs <address>` passes
- [ ] New tables have row security; `supabase/tests/security.sql` shows all true
- [ ] Supabase advisors show nothing new
- [ ] New screens checked at phone width, in light and dark
- [ ] After deploy: log in, answer one question, open the admin panel

## Rolling back
- App: in Cloudflare → Workers → trivuz → Deployments, roll back to the previous version. Or revert the merge commit and push.
- Database: do not delete data. Write a new migration that undoes the change. Because changes are additive, rolling back the app alone is usually enough.

## Watching production
- App crashes and slow loads: Admin → App errors.
- Server requests, errors and timing: Cloudflare → Workers → trivuz → Observability.
- Database load and logs: Supabase dashboard → Reports and Logs.
- Background jobs: `select * from cron.job_run_details order by start_time desc limit 20;`
- Cheating signals: Admin → Match flags.

## Backups
- Content (curriculum, questions, notes): Admin → Settings → Download backup. Do this every week and after big imports.
- Student data: the free Supabase plan keeps **no automatic backups**. Before real students depend on the app, either upgrade to a paid plan (daily backups) or run `supabase db dump` regularly from a trusted computer.

## Tests
| What | Command |
| --- | --- |
| Unit | `npm test` |
| End to end (smoke) | `node e2e/smoke.cjs http://localhost:3000` after `npm run build && npx next start` |
| Page load | `node scripts/load.mjs http://localhost:3000` |
| Database security | run `supabase/tests/security.sql` |
| Database flow, exam lock, features | `sh supabase/tests/run.sh` on a local database (CI does this on every change) |
| Database speed | run `supabase/tests/load.sql` (rolls itself back) |

## Not yet set up
- Supabase → Authentication → URL Configuration: Site URL and the `/reset` redirect address.
- Email confirmation (Supabase → Authentication → Providers → Email). Turn it on only after email sending works.
- Leaked-password protection (needs a paid Supabase plan).
