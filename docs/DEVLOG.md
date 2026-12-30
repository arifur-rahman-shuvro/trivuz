# Development log

## 2026-12-23

- M1: curriculum admin, JSON question import, QBank, tutor and timed practice. Database on Supabase (Singapore).
- Cloudflare Workers deployment through GitHub Actions; live at https://trivuz.official-trivuz.workers.dev
- Bottom navigation (Home, QBank, Revise, Progress, Me), feature-module structure, roadmap.
- Navigation changed: Home, Revise, Practice (centre button), History, Progress. Profile is the avatar at the top; the question bank is admin-only (Profile → Question bank).
- Added: Quick 10, Daily challenge, History, difficulty-wise performance, question reporting with an admin Reports screen, admin question search, strike-out options, keyboard shortcuts (A–F or 1–6, Enter, arrows, M to flag).
- Migration `reports_daily_challenge_stats` applied to the live database; checked in a rolled-back transaction.
- Known limits: admin search covers the latest 500 questions; History shows the latest 30 tests; leaked-password protection is off in Supabase Auth.
- Board and year on questions, with filters in Practice. Pictures (admin upload, 1 MB, public bucket `question-images`) and pipe tables in question text. Optional option shuffle (per device). Topic export as JSON.
- Migration `board_year_and_question_images` applied; checked in a rolled-back transaction (import, filters, counts, upload permissions). Security advisors: no new kinds of findings.
- Known limits: pictures cannot be deleted from the app; a picture address is public to anyone who has it.
- CSV file or spreadsheet cells can be imported; question version history with restore; publish shown drafts; full syllabus test; time per question on results; completed chapters in Progress; share of students per option (from 10 answers).
- Migration `option_stats` applied (new function and index only); checked in a rolled-back transaction.
- Known limits: .xlsx files must be saved as CSV or copied as cells.
- M2: revision schedule (1, 3, 7, 14, 30 days; rule shown to students), Learning/Reviewing/Mastered, due-today queue, 14-day calendar, repeated and difficult sets, chapter and topic revision, mistake notebook with notes and print/PDF, confidence tap, due reminder on Home.
- Migrations `revision_system` and `revision_guess_shortens_wait` applied (new column, table and functions); checked in a rolled-back transaction.
- Still open in M2: reminders outside the app, a separate revision history.
- M3: admin-made exams (frozen paper, own order per student, duration, marks, negative marking shown before start, window, attempt limit, delayed answers, secret draft-only papers), Exams screen with attempts and comparison, result by subject/chapter/topic and slowest questions. Exam attempts are kept out of practice statistics.
- Migration `exams` applied (new tables and columns; several functions replaced in place); checked in a rolled-back transaction.
- Still open in M3: trend charts, OMR-sheet mode. Exam rules (counts, minutes, negative marking) are set per exam by the admin.
- M4: onboarding (class, group, subjects, target, exam date, guardian consent tick), dashboard (today, streak, study time, countdown, scheduled exams, results), profile settings, password reset and change, data export, account deletion (not for admins), topic accuracy. Practice, Exams and the daily challenge follow the student's class.
- Migrations `student_profile_dashboard` and `delete_own_account` applied; checked in rolled-back transactions.
- Needs a setting in Supabase Auth: Site URL https://trivuz.official-trivuz.workers.dev and redirect URL .../reset, or password links will not return to the app.
- Known limits: preset pictures only; consent is self-declared, not verified.
- M5: separate admin environment (own colour, header, navigation) with a Student view / Admin panel switch on the avatar; dashboard, review queue (approve, send back with a note), users and roles (editor, reviewer, exam manager, support, super admin), suspension, announcements, audit log written by database triggers, feature switches.
- Migrations `admin_environment` and `duplicate_check_keeps_bangla_marks` applied; role permissions checked in a rolled-back transaction. Security advisors: only the known kinds of notice.
- Permissions live in `public.can()`; `lib/roles.ts` mirrors it for the screens. Change both together.
- Still open in M5: question source management, abuse reports, notification management, and settings for the gamification, tournament and leaderboard features that do not exist yet.
- M6: XP ledger, levels (step × n × (n−1)), subject XP, 120 badges in 24 families with five tiers, titles, frames, accessories, prestige star per 50 levels, daily and weekly streaks, streak XP bonus, topic and chapter mastery skill tree, level-up and badge pop-ups, admin "XP and badges" settings.
- Migration `gamification` applied (new tables, columns and functions only); checked in a rolled-back transaction: XP is not given twice, locked cosmetics are refused, students cannot write XP.
- Rules that stop farming: a question pays in full only once, again only after 3 days; half if missed within the last day; answers under 2 seconds pay nothing; daily cap; exam answers pay a flat amount so nothing leaks before release.
- XP is added when the student next opens Home, Rewards or a finished test. Earlier answers count.
- M7: daily, weekly, monthly and season missions (subject, chapter and topic missions pick the weakest area); eight boss battles with three tiers, boss HP, lives, timer, stages, medals and history; admin settings for both.
- Migration `quests_and_bosses` applied (new tables, column and functions; the XP ledger's allowed kinds widened); checked in a rolled-back transaction: lives are enforced on the server, a boss pays once a week, students cannot write results.
- Missions and finished battles are settled when the student next opens Home, Quests or a result.
- M8: Progress has an Analysis tab (accuracy, speed, activity heatmap, weekly and monthly, weak and strong topics, radar, knowledge map, revision backlog, attempt comparison, board frequency); leaderboard (XP, accuracy, badges; by period, class, subject, chapter); notification bell and inbox with per-kind switches, reminder hour and quiet hours.
- Leaderboard is off for every student until they turn it on; only display name, picture, class and score are shown; staff are never listed.
- Migrations `analytics_leaderboards_notifications` and `notifications_fix_ambiguous_date` applied; checked in a rolled-back transaction.
- Still open in M8: push notifications (needs keys and a scheduled sender), so quiet hours only silence the bell; tournament notices (M10); competitive rating and its board (M9).
- M9: Arena — quick, ranked, 2v2 and free-for-all matches from public matchmaking; standard, speed, accuracy, survival and mixed styles; mixed, subject, chapter or topic questions; rating, placement matches and tiers; history, rematch, answer review; match flags page for staff.
- The server picks the questions, keeps the clock, hides the answer until time is over and works out scores and ratings. The app only polls and sends the chosen option, so a dropped connection resumes by itself.
- Opponents appear as "Player" unless they turned the leaderboard on. There are no bots, private rooms or invites.
- Push notifications: `public/sw.js`, a per-device switch in Notifications, edge function `send-push` run by pg_cron every 30 minutes. Keys are generated by the function on its first run and stay in the database. Quiet hours are respected. Signing out removes the device.
- Migrations `competitive_arena`, `arena_rankings_and_push` and `push_service_grants` applied. New extensions: pg_cron, pg_net. Checked in rolled-back transactions.
- Not yet tested with two real accounts, or a real push on a real device. On iPhone, push works only after adding the site to the Home Screen.
- PWA: installable (manifest, maskable icon, shortcuts), install card on Home and profile (instructions on iPhone), offline screen. `public/sw.js` is registered on every page and caches only the offline screen and icon. Offline practice stays in M11.
- M10: public tournaments — championship (one round), knockout, league and Swiss; public, national, SSC, HSC, subject and chapter types; one-time, daily, weekly, monthly and seasonal (with automatic repeat); registration, schedule, bracket or pairings, standings, rules, history, integrity reports; admin create, cancel, disqualify, verify (gives XP) and archive.
- Each round is one frozen paper with a time window, run by the existing exam engine, so questions, timer and marks are server-side and a dropped connection resumes. Players in a pair are compared on the same paper; they do not need to be online together.
- `tick_tournaments()` (pg_cron, every minute, and on page load) starts, settles and pairs rounds. Fewer than 2 players at start cancels. Staff cannot register.
- Migration `tournaments` applied; all four formats run end to end in a rolled-back transaction. No real tournament has been played yet.
- M11: offline practice at `/offline` (download up to 150 questions: due revision, bookmarks, your subjects; 5 downloads a day), answers kept in IndexedDB and synced with an id each (safe to resend; added to history, never overwriting). Offline banner, retry screens, error screen, low data mode, picture shrinking on upload.
- Downloaded questions carry their answers, so offline answers earn no XP, badges or ranking. Tournament papers that are open are never included. Signing out syncs, then removes downloaded questions.
- `public/sw.js` keeps the offline page, its scripts and maths fonts, and refreshes them when the app is opened online.
- Background sync runs only while the app is open (the service worker has no login), so that item stays partial.
- Slow-phone check (1.6 Mbit/s, 300 ms, 4× slower CPU): login about 2.7 s and 217 KB, offline page about 3.2 s and 295 KB on first visit.
- Migrations `offline_practice`, `offline_earns_no_streak_xp`, `offline_earns_no_mastery_badge` applied and checked in rolled-back transactions.

## 2026-12-25 — Profile, roles and admin tools (M4, M5)

- Private profile photo (owner only; others see the emoji picture), privacy switches, guardian consent record.
- Profile showcase, dashboard achievements, mastery overview and upcoming tournaments.
- Seventh role: Tournament Manager. Tournament tools moved from Exam Manager to this role (admins keep both).
- Player reports, leaderboard moderation, notification switches, question source management.
- Still open: email verification and password-reset links need the Supabase Auth settings.
- Database checked with a rolled-back test; screens checked with mocked data, not real accounts.

## 2026-12-25 — Curriculum depth and study tools (M1–M3)

- Subtopics, curriculum versions, academic year, board-syllabus and NCTB mapping, optional subject, weekly target.
- Solution steps, Excel (.xlsx) import, paper filter, exam kind filter and score trend, revision history.
- OMR answer sheet for timed tests; chapter notes and formula sheets, readable offline once opened.
- A new curriculum version copies chapters and topics only; questions stay with the old version until re-imported.

## 2026-12-25 — Design and accessibility

- Accent colours, text size, sound and vibration switches (off by default), XP and level-up effects, reduced-motion support.
- Skip link, page titles, screen-reader answers, Bangla text marked as Bangla, tappable charts.
- Automated axe-core WCAG A/AA checks on the main screens (mocked data). Not tested with a real screen reader.
- Bangla interface stays unbuilt: the roadmap marks it as future and the app language is English.

## 2026-12-25 — Security and release

- Found and closed: two newer tables still had TRUNCATE rights for app users. Default privileges changed so it does not recur.
- App error and slow-load log (Admin → App errors), fast-answer list under Match flags, content backup download, security headers.
- Tests: smoke test and page load test in CI; database security, flow and speed scripts in supabase/tests. 2000 made-up students: busiest queries under 60 ms (rolled back).
- Core data records listed in the roadmap were checked against the database tables.
- Not done: automatic database backups (needs a paid plan or a trusted computer), email verification and reset links (Supabase Auth settings).

## 2026-12-26 — Audit, trust and second build round

- Self-audit found that questions of a coming exam could be practised or downloaded. Closed: they are hidden from every picker until the exam's last time passes. An exam with no times set locks nothing.
- Answer time is capped by the server clock. CI builds a fresh database from the migrations and runs the database tests.
- Navigation: Home, Revision, Practice, Compete, Progress. History sits inside Progress; My Space holds the rest.
- Ten-minute mission, retry mistakes, difficulty breakdown, "attempted" pool, mistake reasons, statement hints, weak topics, revision backlog cap, confidence/reason/pace panels, problem reports and question checks.
- Not built (need real usage first): percentile, measured difficulty, improvement league, ghost run.
- Not tested with real accounts, two players or real phones.

## 2026-12-26 — Product transformation pass

Shipped: design tokens (light, dark, AMOLED), skeleton loading, Home "Next best action" (rules in `lib/next.ts`), Compete dashboard,
Progress standing (`standing()` in `lib/stats.ts`), sticky question actions, admin search (Ctrl K) and breadcrumbs,
import preview, exam checks before creation. Read RPCs no longer advance tournaments or matches (cron does).

Measured locally with mocked data, 390px, 4x CPU, ~1.6 Mbps, 150 ms latency. LCP before → after:
Home 2.24 → 2.28s, Practice 2.20 → 2.26s, Progress 2.10 → 2.07s, Compete 2.12 → 2.09s. CLS ≤ 0.015.
Web fonts were tried and removed: they took LCP to 3.0–3.4s.
axe (WCAG 2.2 AA rules) on 10 student/admin screens, light and dark: no violations after one contrast fix.
INP was not measured. Nothing was tried with real accounts, phones or two players.

Not done: desktop two-column layouts, full Admin Studio redesign, browser end-to-end tests for the new screens.

## 2026-12-26 — Question timers and match scoring

Migration `20261226103024` (applied to production; `supabase/tests/scoring.sql` passes on a fresh database).
Ranked matches (all formats) and standard matches: +100 correct, -25 wrong, -5 skip or timeout, +10/+5/+0 for a correct
answer in the first/middle/last third. Ties: correct answers, then total response time (unanswered counts as the full timer).
Answers arriving at or after the server deadline are refused; there is no grace second any more.
Timers: standard, accuracy and mixed use each question's solve time (capped at 180 s); speed and survival keep theirs.
Casual speed, accuracy, survival and mixed keep their old points. Solve time is estimated by a database rule when a
question is saved; importers and editors can set `suggested_time_limit_seconds`.

## 2026-12-26 — Question Studio

- Add questions: missing chapters and topics are created by the import (`admin_import`, migration `20261226104145`), all or nothing; near-duplicate names are refused.
- Add questions: "Copy prompt for AI" (`lib/prompt.ts`). By the owner's decision no AI runs inside the app.
- Questions: field-by-field form for new and edited questions (replaces editing raw JSON).

Not built from the Question Studio brief: in-app extraction, uploads of source pages, prompt version history (dropped with in-app AI);
multiple-answer questions (the schema and SSC/HSC papers use one answer); a separate "submitted / under review" status
(drafts plus "sent back" notes remain); image cropping; split-screen source review.

## 2026-12-26 — Motion, SVG identity, academic ranks
- Scope: the rebuild and transformation briefs, without the 20-theme collection (user, 2026-12-26).
- Emojis on student screens replaced by one SVG icon set (`ui/Icon.tsx`); stored badge, boss and avatar emojis are drawn as icons, no data change.
- Ranks are now Novice III to Luminary (`lib/rank.ts`), a label over the unchanged match rating. Emblems in `ui/RankEmblem.tsx`.
- Motion is CSS and SVG only (no animation library), and stops under reduced motion.
- No database change.
- Open: the briefs ask for friends and private rooms, which were excluded earlier; needs the user's decision.

## 2026-12-26 — Friends, challenges and private rooms
- Approved by the user on 2026-12-26, replacing the earlier "no friends" rule. No chat or feed.
- Add by player ID only (students are under 18, so names are not searchable). Block, unblock and a switch to stop requests.
- A challenge is a private room with one invite. Room matches (`matches.mode = 'private'`) change no rating and give no XP.
- Not built: online status, friend-of-friend discovery, rematch button for room matches.
- Migration `friends_and_private_rooms` (additive); tests in `supabase/tests/social.sql`.

## 2026-12-26 — Practice filters and rank history
- Practice: question type and "keep bank order" under More filters (`create_session` gained `p_types`, `p_order`).
- Compete: highest rank and rating line for the last 30 ranked matches (`my_rank_history`). Placement matches set no highest rank.

## 2026-12-27 — Profile tabs and achievements
- My Space: header (player ID, class, match rank, joined) and tabs Overview, Competitive, Settings (`/me?tab=`).
- Competitive: season played, won, win rate; rank history; last 10 matches.
- Badges: filter (all, unlocked, in progress, locked), tier colour and last unlock date. No database change.

## Desktop layout

- Sidebar can collapse to icons (remembered on the device); the frame is wider.
- Home, Compete, Progress, Practice and My Space use two columns from 1024px. Phone order and layout are unchanged.
- The practice builder starts open on large screens.
- Fixed: the selected "Practice" item in the desktop sidebar was invisible.
- Checked with mocked data at 390, 1280, 1440 and 1920. Not checked on a real device.

## Admin studio

- Sidebar with icons, full height, collapsible.
- Questions: status tabs with counts, list beside detail on large screens (opens under the row on phones), select many to publish, unpublish or archive.
- Review queue: list beside the draft on large screens; J next, K previous, A approve. Phones are unchanged.
- Add questions and Dashboard use the wider space.
- No database or permission changes. Checked with mocked data at 390, 1280 and 1440; publishing was not exercised against the real database.

## Two-file question import

- `TRIVUZ-Questions.json` + `TRIVUZ-Assets.zip`, documented in `docs/QUESTION_PACKAGE.md`. AI prompt v6 asks for both.
- Admin, Add questions: check, review (edit or skip), approve, history, undo. Pasting JSON or a table still works.
- Pictures can be enlarged on every screen and show a message if they fail to load.
- Migration `import_batches` (additive).
- Not built: near-duplicate (fuzzy) detection, storage usage screen, unused-picture cleanup, picture cropping or replacing inside the review, saving a half-reviewed package.
- Checked with a mocked server and a made-up package; no real AI output or real upload has been tried.

## Near duplicates, curriculum delete, archived questions

- Near-duplicate check (`lib/similar.ts`): warnings in the package review, and "Find near duplicates" on Questions.
- Deleting a subject, paper, chapter, topic or subtopic deletes its questions. Questions in past tests, exams or matches are
  archived, marked `removed` and moved to a hidden holding topic, so results stay. Admin only, type DELETE to confirm.
- Archived filter asks the server, counts are exact, tabs wrap on phones, "Restore to draft" added.
- Migration `delete_curriculum`.

## Fix problems in place, delete questions

- Add questions: each problem or duplicate is shown with its whole question and Edit, Delete and Edit JSON (paste and two-file flows).
- Admins can delete questions: from the list (one or many) and from near duplicates, including all exact copies.
- Migration `delete_questions`: `admin_delete_questions`; import errors now carry block and question numbers.

## New look

Restyled the whole app after a dashboard reference the owner supplied: soft white pages, rounded pastel cards, a floating navy menu (top on large screens, bottom on phones), and a three-column Home with a weekly/monthly activity chart and a week strip built from real answers. Menu items, order and routes are unchanged. No database change. Primary buttons are navy because white on the reference lavender is too faint to read. Checked: typecheck, unit tests, build, screenshots with mocked data at 360 to 1440 px, light and dark. Not checked on a real phone.
- Every page restyled in one Navy + Pastel system (`app/look.css`, loaded after `globals.css`): page headers, buttons, tabs, cards and tiles, forms, dialogs, tables, badges, empty states, two-column lists on desktop, new login layout. Navigation items, order, routes, data calls and database unchanged.
- Checked with mocked data: student and admin routes and login at 360, 768, 1024 and 1440 px (no horizontal overflow, no page errors); screenshots at 390 and 1280; level-up dialog, view switcher, dark and black themes. Typecheck, 63 unit tests and build pass. Not checked: real devices, every button and form one by one.

## Opening animation removed

At the owner's request the animated network opening screen and every part that used it were removed, with the earlier plain loading states restored. No database or dependency change.

## Illustrated student Home

Student Home in the light theme follows the owner's blue-and-white reference, using 12 supplied illustrations (`public/home/`, about 140 KB; spec in `docs/home/`). Dark and black themes and all other pages are unchanged. Navigation items, order and routes are unchanged; the bottom bar is restyled on Home only. Progress has a new "Questions by date" list, which the Home calendar links to. No database change. Checked with mocked data at 360, 393 and 1280 px: no page errors, no sideways scroll. Not checked on a real phone.

## 2026-12-28: illustrated Practice screen

- `/practice` rebuilt to the owner's reference screenshot, with his generated artwork in `public/practice/` (backgrounds painted into the PNGs were cut out in code; the PNG masters are not in the repo).
- New pages: `/practice/explore`, `/practice/full`, `/practice/custom` (the former test builder), `/practice/images` (placeholder).
- "You've got this!" starts the 10-minute mission; Home's mission step now opens Explore All, where it is listed first.
- Sizes in `app/practice.css` are in reference pixels. Roboto (latin) is self-hosted for these pages only.
- Not built: picture-only practice (needs a filter in `create_session`) and Concept Practice (not defined).

## Home: tournaments and exam results

The light-theme Home now draws Upcoming tournaments and Recent exam results after the owner's second reference, from real data, with loading and empty states; no new image was needed (the trophy and leaf sprig are reused). "Running now" reads "Ongoing" on Home. "See all" opens `/exams#attempts`. No database change.

## Compete: illustrated screen

- `/compete` rebuilt to the owner's reference screenshot with his artwork in `public/compete/` (white backgrounds cut out in code, banner widened in the quiet middle; the PNG masters are not in the repo).
- New page `/compete/more` (Explore All): every mode, rank history and recent matches.
- `/arena` now accepts `?mode=` and `?format=`; Survival opens a quick match in the survival style.
- Shown from real data, so it differs from the reference: season is the calendar quarter, the daily quest is the student's own, leaderboard values are this week's XP, "LIVE NOW" appears only while a tournament runs.
- Not built: Friends ranking tab (says "coming soon") and a "win 2 matches" quest; both need database changes. No database change.

## 2026-12-28 Illustrated Progress screen
- Light theme: new Overview and Analysis layout from the reference screenshots, with the supplied art in `public/progress/`. Dark themes keep the previous screen.
- Detail pages `/progress/{subjects,chapters,topics,difficulty,strong,weak,boards}` with back and search.
- Taps: tabs, activity squares, charts (7 days / 8 weeks, 3 / 6 / 12 months), pillars, subject ring, knowledge map. Motion is off under reduced motion.
- Database: added read-only `my_skipped()` (migration `progress_skipped`), no data changed.
- Checked with mocked data at 320, 360, 393 and 1280 px, empty state and dark. Not checked on a real phone.

## Revision: illustrated screen

- `/revise` rebuilt to the owner's reference with his artwork in `public/revise/` (white backgrounds cut out in code; the PNG masters are not in the repo).
- New page `/revise/history` holds what was the history button's list. `/revise/notebook` is unchanged.
- The "Due today" card is replaced: tapping today's date starts it (30 oldest first); "See All" opens the counts and a start button. Weak topics stay below the chapters.
- On this screen the centre dock button has no caption, as in the reference. No database change.

## 2026-12-29 Illustrated Custom Exam and test page
- `/practice/custom` and `/session` rebuilt from the owner's references (light theme; dark keeps dark surfaces). Icons in `public/exam/`, Noto Sans Bengali self-hosted (OFL).
- Custom Exam: number of questions, type, board, year, order, subject/paper/syllabus switches are under More filters; + opens topics; Explore All shows every subject opened.
- Test page: Next reads Submit (tutor, answer picked) or Finish (last question); numbers show 21 at a time with "Show all"; the bottom bar now stays during a test.
- No database change. Checked with mocked data at 320, 393, 1280 px and dark. Not checked on a real phone.

## 2026-12-29 Illustrated Arena, Friends, Private Room, History, Tournaments
- Rebuilt to the owner's references with his artwork in `public/play/`. Shared pieces in `modules/play/`, styles in `app/play.css`.
- New page `/room` (Private Room) uses the existing room functions; linked from Friends and Explore All.
- Tournaments gained All/Upcoming/Ongoing/Completed filters, a notifications button, and Try again on errors (also History and Arena).
- No database change. Checked with mocked data at 320, 393, 1280 px and dark. Not checked on a real phone or against the live database.

## 2026-12-30 Illustrated Leaderboard and Mistake Notebook
- `/ranks` and `/revise/notebook` rebuilt to the owner's references with his artwork in `public/boards/`.
- Empty leaderboard tabs now have a button (practice, or ranked match for Rating). Rating wording says ranked matches, not quizzes.
- Print / PDF keeps a plain white layout. No database change.
- Checked with mocked data at 320, 393, 1280 px, dark and print. Not checked on a real phone or against the live database.

## 2026-12-30 Illustrated My Space
- `/me` rebuilt to the owner's references with his artwork in `public/myspace/` (Overview, Competitive, Settings).
- Achievement tiles use one picture per badge family and open their detail on tap. Added links to Progress and Badges, a "Play a match" button when there are no matches, and show/hide on the new password field.
- All earlier functions are kept, including account deletion for students. No database change.
- Checked with mocked data at 320, 393 and 1280 px, Light and Dark. Not checked on a real phone or against the live database.

## 2026-12-30 Dark theme
- Two themes only: Light and Dark. AMOLED removed; a saved AMOLED choice opens as Dark.
- Light/Dark switch in the student header (between Notifications and My Space), desktop side bar, admin header and the sign-in pages.
- Dark keeps the Light layout: `scripts/dark-theme.mjs` builds `app/dark.generated.css` from the Light styles (run `npm run theme` after changing colours; a test fails if you forget). Hand-tuned rules are in `app/dark.css`, night backgrounds in `public/dark/` (`scripts/dark-scenery.py`).
- Home and Progress now show the same illustrated screens in both themes; the old plain versions and their unused parts were deleted.
- Checked with mocked data: all routes in Dark at 393 px, several at 320 and 1280 px; Light compared pixel by pixel with the previous build. Not checked on a real phone or against the live database.

## 2026-12-30 Quality pass: navigation, loading, contrast

- The header and navigation now stay mounted (`shell/AppFrame.tsx`, `app/admin/layout.tsx`); pages no longer wrap themselves. The profile is re-read behind the page on each change.
- Home holds the level card's place while loading; the four main pages preload their top picture.
- Light: dialog buttons inside tests and quests had navy text on navy. Dark: admin teal buttons had white text.
- Pictures and fonts get cache headers (`public/_headers`).
- Migration `20261230115344_foreign_key_indexes` (additive, applied to production).

Lab measurements (local server, mock data, 4x CPU, ~1.6 Mbps, 150 ms): LCP on Practice/Revise/Compete about 3.9-4.0 s to 2.3-2.5 s; Home layout shift 0.13 to 0.
Fixed afterwards: the Progress date map now has 24 px cells and scrolls sideways (axe: no WCAG A/AA findings on any route, light theme, mock data).
Home downloads about 256 KB compressed JavaScript before it starts, nearly all shared framework and Supabase; earlier 360 KB figures included prefetched pages.
Open: leaked password protection is off (needs the owner's approval).

Handoff: not tested on a real phone or against the live database from the app.
