# Build plan (26 Dec 2026)

Status: phases 0 and 2–6 built. Phase 1 (real content and testers) is the owner's. Phase 7: automated checks done; real-phone testing open.

Order matters: trust first, then navigation, then new ideas. Each phase ships on its own after tests pass.
Out of scope as before: AI features, friends, rivals, chat, groups, private tournaments, spectating, replay.

| Phase | Build | Done when |
| --- | --- | --- |
| 0 Trust | Lock questions of unreleased exams everywhere; server-checked answer time; database tests in CI | A locked question appears in no picker |
| 1 Content and testers (owner) | Real questions; 5–10 students; two-phone script | Every journey passes on phones |
| 2 Navigation | Home, Revision, Practice, Compete, Progress; History inside Progress; My Space from the avatar | Every feature within 2 taps |
| 3 Practice | Simpler landing; retry mistakes; difficulty breakdown; "attempted" pool; ten-minute mission | A session starts in 1 tap |
| 4 Revision | Capped daily list after a break; mistake reason; weak-topic flag; confidence calibration | A returning student sees a capped list |
| 5 Insights | Coverage map, statement hints, pacing, guess impact | No label on thin data |
| 6 Admin and support | Report-a-problem queue; question quality flags | A report can be closed |
| 7 Release quality | Tests, accessibility, security advisors, handoff report | Checklist in OPERATIONS.md passes |

Lock rule: a question is hidden while it belongs to a published exam whose opening, closing or answer-release time is in the future.
An always-open mock test (no times set) locks nothing.

Later, needs real usage first: percentile, measured difficulty, improvement league, ghost run.
