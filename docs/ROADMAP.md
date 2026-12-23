# ত্রিভুজ roadmap

The working plan. Every item in [FEATURES.md](FEATURES.md) appears below once per group. Detail rules are in [BLUEPRINT.txt](BLUEPRINT.txt); section numbers are given per milestone.

Legend: `[x]` done · `[ ]` to do · *(partial)* started · ★ added idea, not in the original spec.

## Order of work

Milestones run in order M1 → M11. A milestone closes only when its boxes are ticked, tests pass, the screens work on a phone, and a short entry is added to [DEVLOG.md](DEVLOG.md).

| Milestone | Scope | Done |
| --- | --- | --- |
| M1 | Foundation, question bank and practice | 44/77 |
| M2 | Revision and mistake notebook | 3/16 |
| M3 | Exams, mock tests and public tests | 0/33 |
| M4 | Accounts, onboarding, dashboard and profile | 12/46 |
| M5 | Admin and content operations | 5/35 |
| M6 | Gamification: XP, levels, achievements, cosmetics | 0/26 |
| M7 | Quests and boss battles | 0/32 |
| M8 | Analytics, leaderboards and notifications | 0/54 |
| M9 | Competitive arena | 0/25 |
| M10 | Public tournaments and championships | 0/23 |
| M11 | Offline, performance and release hardening | 0/16 |
| Always | Checked in every milestone | 20/116 |

## M1. Foundation, question bank and practice

Blueprint §0–6.

### 1. Academic & Curriculum System

- [x] SSC (Class 9–10)
- [x] HSC (Class 11–12)
- [x] Science Group
- [x] Humanities Group
- [x] Business Studies Group
- [x] Subject Management
- [x] Paper Management
- [x] Chapter Management
- [x] Topic Management
- [ ] Subtopic Management
- [ ] NCTB Curriculum Mapping
- [ ] Board Syllabus Mapping
- [ ] Curriculum Versioning
- [ ] Academic Year Management
- [ ] Optional Subject Support
- [ ] Study Targets
- [x] Subject-wise Progress
- [ ] Chapter Completion Tracking *(partial)*

### 2. Mcq Question Bank

- [x] MCQ Question Bank
- [ ] Board Question Bank *(partial)*
- [ ] Previous Year Questions *(partial)*
- [ ] Board-wise Questions
- [ ] Year-wise Questions
- [x] Subject-wise Questions
- [ ] Paper-wise Questions *(partial)*
- [x] Chapter-wise Questions
- [x] Topic-wise Questions
- [ ] Subtopic-wise Questions
- [x] Difficulty Levels
- [ ] Question Sources & References *(partial)*
- [x] Detailed Answer Explanations
- [ ] Step-by-step Solutions *(partial)*
- [x] Mathematical Formula Support
- [ ] Image-based Questions
- [ ] Diagram-based Questions
- [ ] Table-based Questions
- [ ] Question Search *(partial)*
- [ ] Advanced Filters *(partial)*
- [x] Question Bookmarking
- [x] Question Reporting
- [ ] Duplicate Question Detection *(partial)*
- [ ] Question Version History *(partial)*
- [ ] Question Review System *(partial)*
- [ ] Question Approval System *(partial)*
- [ ] Question Import (CSV/Excel/JSON) *(partial)*
- [ ] Question Export

### 3. Practice Arena

- [x] Quick Practice
- [x] Chapter Practice
- [x] Topic Practice
- [x] Subject Practice
- [ ] Full Syllabus Practice *(partial)*
- [x] Random Practice
- [ ] Previous Board Question Practice
- [ ] Model Question Practice
- [x] Weak Topic Practice
- [x] Mistake-based Practice
- [x] Bookmarked Question Practice
- [x] Easy Practice
- [x] Medium Practice
- [x] Hard Practice
- [x] Timed Practice
- [ ] Unlimited Practice *(partial)*
- [x] Custom Practice
- [x] Daily Practice Challenge
- [x] Question Shuffle
- [ ] Option Shuffle
- [x] Instant Feedback
- [x] End-of-session Feedback
- [x] Question Navigation
- [x] Flag for Review
- [x] Save & Resume Practice
- [x] Practice History
- [x] Practice Results
- [x] Accuracy Tracking
- [ ] Speed Tracking *(partial)*
- [x] Topic-wise Performance
- [x] Difficulty-wise Performance

**Added ideas**

- [x] ★ Strike out options you have ruled out
- [x] ★ Keyboard shortcuts 1–4, Enter and arrows
- [ ] ★ Share of students who chose each option, after answering (anonymous totals)

## M2. Revision and mistake notebook

Blueprint §8.

### 5. Smart Revision System

- [x] Automatic Wrong Answer Collection
- [ ] Personal Mistake Notebook *(partial)*
- [x] Bookmarked Questions
- [ ] Difficult Question Collection
- [ ] Repeated Mistake Detection
- [ ] Spaced Repetition
- [ ] Daily Revision Queue
- [ ] Weekly Revision Plan
- [ ] Revision Calendar
- [x] Subject-wise Revision
- [ ] Chapter-wise Revision *(partial)*
- [ ] Topic-wise Revision *(partial)*
- [ ] Revision Reminders
- [ ] Revision History
- [ ] Mastery Tracking
- [ ] New → Learning → Reviewing → Mastered Lifecycle

**Added ideas**

- [ ] ★ Confidence tap (sure, unsure, guess) that feeds the revision schedule
- [ ] ★ Printable mistake sheet (PDF)

## M3. Exams, mock tests and public tests

Blueprint §7.

### 4. Examination & Mock Test System

- [ ] SSC Board Exam Simulation
- [ ] HSC Board Exam Simulation
- [ ] Subject Mock Test
- [ ] Chapter Mock Test
- [ ] Topic Mock Test
- [ ] Full Syllabus Mock Test
- [ ] Previous Board Exam Simulation
- [ ] Model Test
- [ ] Weekly Mock Test
- [ ] Monthly Mock Test
- [ ] Custom Test Builder
- [ ] Scheduled Public Tests
- [ ] Configurable Exam Duration
- [ ] Configurable Question Count
- [ ] Configurable Total Marks
- [ ] Negative Marking Configuration
- [ ] Question Randomization *(partial)*
- [ ] Option Randomization
- [ ] Exam Question Palette *(partial)*
- [ ] Answered/Unanswered Status *(partial)*
- [ ] Mark for Review *(partial)*
- [ ] Auto Submit *(partial)*
- [ ] Manual Submit *(partial)*
- [ ] Exam Timer *(partial)*
- [ ] Exam Result *(partial)*
- [ ] Detailed Answer Review *(partial)*
- [ ] Correct/Incorrect/Unanswered Analysis *(partial)*
- [ ] Subject-wise Result Analysis
- [ ] Chapter-wise Result Analysis
- [ ] Topic-wise Result Analysis
- [ ] Attempt History
- [ ] Attempt Comparison
- [ ] Exam Performance Trends
- [ ] Negative marking visible before start
- [ ] Separate exam statistics from practice statistics
- [ ] Immutable exam and question snapshots
- [ ] Answer release time

**Added ideas**

- [ ] ★ OMR-sheet mode that looks like the board answer sheet
- [ ] ★ Pacing report: where the time went

## M4. Accounts, onboarding, dashboard and profile

Blueprint §3, §15.

### 18. Authentication & Account System

- [x] User Registration
- [x] Login
- [x] Logout
- [ ] Email Verification *(partial)*
- [ ] Password Recovery
- [x] Secure Session Management
- [ ] Profile Management *(partial)*
- [ ] Account Settings *(partial)*
- [ ] Account Deletion
- [ ] Personal Data Export
- [ ] Role-based Access Control

### 12. Student Dashboard

- [x] Personal Dashboard
- [ ] Today's Study Summary
- [ ] Daily Study Target
- [x] Total Questions Solved
- [ ] Total Study Time
- [x] Overall Accuracy
- [x] Subject-wise Accuracy
- [ ] Chapter-wise Accuracy *(partial)*
- [ ] Topic-wise Accuracy *(partial)*
- [ ] Current Level
- [ ] XP Progress
- [ ] Current Streak
- [ ] Recent Achievements
- [ ] Subject Mastery Overview
- [ ] Chapter Mastery Overview
- [x] Weak Topic Identification
- [x] Strong Topic Identification
- [ ] Upcoming Public Tests
- [ ] Upcoming Public Tournaments
- [ ] Mission Progress
- [x] Recent Practice Sessions
- [ ] Recent Exam Results

### 13. Student Profile

- [x] Student Name
- [ ] Profile Picture
- [ ] Academic Class
- [ ] Academic Group
- [ ] Selected Subjects
- [ ] Personal Statistics
- [ ] XP Display
- [ ] Level Display
- [ ] Rank Display
- [ ] Achievement Showcase
- [ ] Trophy Showcase
- [ ] Learning Goals
- [ ] Profile Privacy Settings
- [ ] Seven roles: Student, Content Editor, Reviewer, Exam Manager, Tournament Manager, Support Moderator, Super Admin
- [ ] Password recovery
- [ ] Guardian consent record for under-18 students
- [ ] Onboarding: class, group, subjects

**Added ideas**

- [ ] ★ Exam countdown with a rule-based daily plan

## M5. Admin and content operations

Blueprint §18.

### 17. Admin Dashboard

- [ ] Admin Dashboard *(partial)*
- [ ] User Management
- [ ] Role Management
- [ ] Account Suspension
- [ ] Academic Curriculum Management *(partial)*
- [x] Subject Management
- [x] Chapter Management
- [x] Topic Management
- [x] MCQ Management
- [x] Question Import
- [ ] Question Export
- [ ] Question Review Workflow *(partial)*
- [ ] Question Approval System *(partial)*
- [ ] Duplicate Detection *(partial)*
- [ ] Question Version History *(partial)*
- [ ] Question Source Management
- [ ] Exam Builder
- [ ] Exam Scheduling
- [ ] Exam Rules Configuration
- [ ] Public Tournament Management
- [ ] Tournament Scheduling
- [ ] Tournament Results Management
- [ ] Leaderboard Management
- [ ] XP Configuration
- [ ] Level Configuration
- [ ] Achievement Configuration
- [ ] Mission Configuration
- [ ] Boss Configuration
- [ ] User Reports *(partial)*
- [ ] Abuse Reports
- [ ] Platform Announcements
- [ ] Notification Management
- [ ] Analytics Dashboard
- [ ] Feature Flags
- [ ] Audit Logs

**Added ideas**

- [ ] ★ Upload a .json file as well as pasting
- [ ] ★ Flag questions whose answer statistics suggest a wrong key

## M6. Gamification: XP, levels, achievements, cosmetics

Blueprint §9.

### 6. Gamification System

- [ ] XP (Experience Points)
- [ ] Student Levels
- [ ] Level Progression
- [ ] Global XP
- [ ] Subject-wise XP
- [ ] Chapter Mastery
- [ ] Topic Mastery
- [ ] Skill Tree
- [ ] Achievements
- [ ] 100+ Achievement Types
- [ ] Titles
- [ ] Badges
- [ ] Trophies
- [ ] Avatar Customization
- [ ] Avatar Accessories
- [ ] Profile Frames
- [ ] Prestige System
- [ ] Daily Streaks
- [ ] Weekly Streaks
- [ ] Milestone Rewards
- [ ] Level-up Animations
- [ ] Achievement Unlock Animations
- [ ] XP Multipliers (Earned Through Gameplay)
- [ ] Quality-adjusted XP
- [ ] Anti-XP Farming
- [ ] Non-pay-to-win Progression

## M7. Quests and boss battles

Blueprint §10–11.

### 7. Quest & Mission Center

- [ ] Daily Missions
- [ ] Weekly Missions
- [ ] Monthly Missions
- [ ] Seasonal Missions
- [ ] Subject Missions
- [ ] Chapter Missions
- [ ] Topic Missions
- [ ] Revision Missions
- [ ] Accuracy Missions
- [ ] Speed Missions
- [ ] Boss Missions
- [ ] Achievement Missions
- [ ] Mission Difficulty Levels
- [ ] Mission Progress Tracking
- [ ] Mission Rewards
- [ ] Mission Completion History
- [ ] Personal Quest Progress

### 8. Boss Battle System

- [ ] Chapter Boss Battle
- [ ] Subject Boss Battle
- [ ] Weekly Boss
- [ ] Grand Challenge
- [ ] Survival Challenge
- [ ] Time Attack
- [ ] Accuracy Challenge
- [ ] Mixed Topic Battle
- [ ] Boss HP Bar
- [ ] Player Progress Bar
- [ ] Multi-stage Boss Challenges
- [ ] Boss Difficulty Levels
- [ ] Medal System
- [ ] Boss Rewards
- [ ] Boss Performance Analysis

## M8. Analytics, leaderboards and notifications

Blueprint §13, §16, §24.

### 14. Analytics & Performance Tracking

- [ ] Overall Performance Analytics
- [ ] Subject-wise Analytics
- [ ] Chapter-wise Analytics
- [ ] Topic-wise Analytics
- [ ] Difficulty-wise Analytics
- [ ] Accuracy Analysis
- [ ] Speed Analysis
- [ ] Time-per-question Analysis
- [ ] Practice Performance
- [ ] Exam Performance
- [ ] Revision Performance
- [ ] Competitive Performance
- [ ] Weak Topic Analysis
- [ ] Strong Topic Analysis
- [ ] Daily Activity Heatmap
- [ ] Weekly Progress
- [ ] Monthly Progress
- [ ] Performance Trends
- [ ] Subject Performance Radar
- [ ] Knowledge Mastery Map
- [ ] Attempt Comparison
- [ ] Improvement Tracking
- [ ] Revision Backlog Analysis

### 10. Leaderboard System

- [ ] Global Leaderboard
- [ ] SSC Leaderboard
- [ ] HSC Leaderboard
- [ ] Subject Leaderboard
- [ ] Chapter Leaderboard
- [ ] Daily Leaderboard
- [ ] Weekly Leaderboard
- [ ] Monthly Leaderboard
- [ ] Seasonal Leaderboard
- [ ] XP Leaderboard
- [ ] Accuracy Leaderboard
- [ ] Competitive Rating Leaderboard
- [ ] Achievement Leaderboard
- [ ] Ranking Eligibility Rules
- [ ] Ranking Tie-breaker Rules

### 15. Notification & Reminder System

- [ ] Daily Study Reminder
- [ ] Revision Reminder
- [ ] Streak Reminder
- [ ] Mission Reminder
- [ ] Achievement Notification
- [ ] Level-up Notification
- [ ] Exam Reminder
- [ ] Public Test Announcement
- [ ] Tournament Announcement
- [ ] Tournament Schedule Reminder
- [ ] Exam Result Notification
- [ ] System Announcements
- [ ] Notification Preferences
- [ ] Quiet Hours
- [ ] Push Notifications
- [ ] In-app Notifications
- [ ] Ranking criteria explained to students; no definitive rank from tiny samples

**Added ideas**

- [ ] ★ Board-frequency map: which topics appear most often across board years

## M9. Competitive arena

Blueprint §12.

### 9. Competitive Arena

- [ ] 1v1 Quick Match
- [ ] 1v1 Ranked Match
- [ ] 2v2 Team Match
- [ ] Free-for-All
- [ ] Public Matchmaking
- [ ] Subject-based Battles
- [ ] Chapter-based Battles
- [ ] Topic-based Battles
- [ ] Speed Battle
- [ ] Accuracy Battle
- [ ] Survival Battle
- [ ] Mixed Question Battle
- [ ] Competitive Rating System
- [ ] Placement Matches
- [ ] Rank Progression
- [ ] Match History
- [ ] Rematch
- [ ] Match Result Verification
- [ ] Server-side Score Validation
- [ ] Server-authoritative Questions
- [ ] Server-authoritative Timer
- [ ] Disconnect Handling
- [ ] Reconnection Handling
- [ ] Anti-cheat Protection
- [ ] Suspicious Activity Detection

## M10. Public tournaments and championships

Blueprint §14.

### 11. Public Tournament & Championship

- [ ] Public Tournaments
- [ ] National-level Championships
- [ ] SSC Championship
- [ ] HSC Championship
- [ ] Subject Championships
- [ ] Chapter Championships
- [ ] Daily Tournaments
- [ ] Weekly Tournaments
- [ ] Monthly Tournaments
- [ ] Seasonal Championships
- [ ] Knockout Tournament
- [ ] League Tournament
- [ ] Swiss Tournament
- [ ] Public Tournament Registration
- [ ] Tournament Schedule
- [ ] Tournament Brackets
- [ ] Tournament Standings
- [ ] Tournament Rules
- [ ] Tournament Results
- [ ] Tournament Rewards
- [ ] Tournament History
- [ ] Result Verification
- [ ] Dispute Reporting for Integrity Issues

## M11. Offline, performance and release hardening

Blueprint §17.

### 16. Offline & Performance System

- [ ] Offline Question Caching
- [ ] Offline Practice
- [ ] Offline Bookmark Access
- [ ] Offline Revision
- [ ] Local Attempt Storage
- [ ] Background Sync
- [ ] Automatic Sync Retry
- [ ] Conflict Resolution
- [ ] Low Data Mode
- [ ] Optimized Image Loading
- [ ] Lazy Loading
- [ ] Fast Page Loading
- [ ] Crash Recovery
- [ ] Network Failure Recovery
- [ ] Mobile Performance Optimization
- [ ] Low-end Device Optimization

**Added ideas**

- [ ] ★ Formula sheets and short chapter notes written by admins, readable offline

## Always. Checked in every milestone

Blueprint §19–23, §27–28.

### 20. Ui/Ux & Visual Experience

- [ ] Premium Gaming-inspired Interface
- [ ] Modern Dashboard *(partial)*
- [x] Mobile-first Design
- [x] Responsive Layout
- [x] Tablet Support
- [x] Desktop Support
- [x] Light Mode
- [x] Dark Mode
- [x] AMOLED Black Mode
- [ ] Custom Accent Colors
- [ ] Smooth Animations
- [ ] Micro-interactions
- [ ] Achievement Animations
- [ ] Level-up Effects
- [ ] XP Gain Animations
- [ ] Interactive Charts
- [ ] Progress Bars *(partial)*
- [ ] Visual Knowledge Map
- [ ] Accessible Typography *(partial)*
- [ ] Math & Diagram Rendering *(partial)*
- [ ] Reduced Motion Support
- [ ] Keyboard Navigation *(partial)*
- [ ] Screen Reader Support
- [ ] Sound Controls
- [ ] Haptic Controls
- [x] English Interface
- [ ] Future Bangla Localization

### 19. Security & Fair Play

- [x] Database Row Level Security
- [x] Server-side Authorization
- [x] Server-side Score Validation
- [ ] Server-side XP Validation
- [ ] Server-side Rating Validation
- [ ] Server-side Tournament Result Validation
- [ ] Rate Limiting *(partial)*
- [ ] Anti-cheat Protection
- [ ] Duplicate Submission Prevention
- [ ] Idempotent Transactions *(partial)*
- [x] Question Data Protection
- [ ] Secure File Upload
- [ ] Suspicious Activity Detection
- [ ] Admin Audit Logs
- [ ] Database Backup
- [ ] Error Monitoring
- [ ] Privacy Controls *(partial)*
- [ ] Abuse Prevention

### 21. Technical & System Architecture

- [x] Next.js
- [x] TypeScript
- [x] PostgreSQL
- [x] Supabase-compatible Architecture
- [x] Modular Monolith
- [ ] Reusable Component System *(partial)*
- [x] Domain-based Architecture
- [ ] Secure API Layer *(partial)*
- [x] Server-side Business Logic
- [x] Database Transactions
- [ ] Real-time Matchmaking
- [ ] Object Storage
- [ ] Caching
- [ ] Background Jobs
- [ ] Structured Logging
- [ ] Error Tracking
- [ ] Performance Monitoring
- [ ] Automated Backups
- [ ] Unit Testing *(partial)*
- [ ] Integration Testing
- [ ] End-to-end Testing
- [ ] Security Testing
- [ ] Load Testing

### 22. Core Data Management

- [ ] User Data
- [ ] Academic Curriculum Data
- [ ] Question Data
- [ ] Question Options
- [ ] Question Sources
- [ ] Question Versions
- [ ] Question Review Records
- [ ] Practice Sessions
- [ ] Practice Answers
- [ ] Exam Records
- [ ] Exam Attempts
- [ ] Exam Answer Records
- [ ] Revision Records
- [ ] Mistake Notebook Records
- [ ] XP Ledger
- [ ] Achievement Records
- [ ] Mission Records
- [ ] Boss Battle Records
- [ ] Match Records
- [ ] Match Participants
- [ ] Match Answers
- [ ] Rating Records
- [ ] Leaderboard Records
- [ ] Tournament Records
- [ ] Tournament Registrations
- [ ] Tournament Results
- [ ] Analytics Records
- [ ] Notification Records
- [ ] Admin Audit Records
- [ ] Offline Sync Records

### 23. Development & Release Requirements

- [ ] Repository Inspection
- [ ] Existing Feature Audit
- [ ] Architecture Planning
- [ ] Database Schema Planning
- [ ] Migration Planning
- [ ] Security Planning
- [ ] Modular Implementation
- [ ] Incremental Development
- [ ] Automated Testing
- [ ] Responsive UI Testing
- [ ] Accessibility Testing
- [ ] Performance Testing
- [ ] Bug Fixing
- [ ] Deployment Verification
- [ ] Rollback Planning
- [ ] Production Monitoring
- [ ] Implementation Documentation
- [ ] Release Checklist

## Never build

Out of scope, not postponed:

- CQ / Creative Questions
- Written-answer Questions
- CQ Evaluation
- AI Tutor
- AI Chatbot
- AI Question Generation
- AI Grading
- AI Recommendations
- Friends System
- Follow System
- Friend Requests
- Direct Messaging
- Private Messaging
- Chat Rooms
- Clans
- Guilds
- Communities
- Social Feed
- Study Groups
- School Communities
- College Communities
- Group Challenges
- Shared Quizzes
- Community Events
- Community Discussions
- Friends Leaderboard
- School Leaderboard
- College Leaderboard
- School Tournaments
- College Tournaments
- Private Tournaments
- Invitation-only Tournaments
- Private Tournament Rooms
- Spectator Mode
- Live Match Watching
- Match Replay
- Replay Sharing
- Community-based Quests
- Group Quests
- Social Profile Sharing
