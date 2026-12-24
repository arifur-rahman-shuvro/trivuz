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
