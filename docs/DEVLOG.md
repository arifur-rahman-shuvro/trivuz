# Development log

## 2026-12-23

- M1: curriculum admin, JSON question import, QBank, tutor and timed practice. Database on Supabase (Singapore).
- Cloudflare Workers deployment through GitHub Actions; live at https://trivuz.official-trivuz.workers.dev
- Bottom navigation (Home, QBank, Revise, Progress, Me), feature-module structure, roadmap.
- Navigation changed: Home, Revise, Practice (centre button), History, Progress. Profile is the avatar at the top; the question bank is admin-only (Profile → Question bank).
- Added: Quick 10, Daily challenge, History, difficulty-wise performance, question reporting with an admin Reports screen, admin question search, strike-out options, keyboard shortcuts (A–F or 1–6, Enter, arrows, M to flag).
- Migration `reports_daily_challenge_stats` applied to the live database; checked in a rolled-back transaction.
- Known limits: admin search covers the latest 500 questions; History shows the latest 30 tests; leaked-password protection is off in Supabase Auth.
