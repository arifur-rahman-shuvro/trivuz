# TRIVUZ Home: Phase 1 specification

Status: Phase 1 only. No application code was changed. Phase 2 starts only after you supply the assets and approve.

## 1. Repository audit (main at 884092d)

| Area | Found |
|---|---|
| Stack | Next.js 16, React 19, TypeScript, Tailwind 4, supabase-js, KaTeX; Cloudflare Workers |
| Home | `modules/home/Home.tsx` |
| Shell and navigation | `shell/Shell.tsx`, `shell/BottomNav.tsx`, `shell/registry.ts` (Home, Revision, Practice, Compete, Progress) |
| Components | `ui/LevelCard`, `ui/Activity` (ActivityCard, WeekStrip), `ui/SessionList`, `ui/Mastery`, `ui/Announcements`, `ui/InstallCard`, `ui/Avatar`, `shell/Bell`, `shell/SpaceSwitcher`, `ui/Celebrate` |
| Styles | `app/globals.css`, `app/look.css`; themes light, dark, AMOLED, five accents, large text |
| Fonts | System fonts only, on purpose (speed on slow data). The reference looks like Android's own Roboto and Noto Sans Bengali, so no font file is needed |
| Icons and art | `ui/Icon.tsx` (own SVG set), `ui/HeroArt.tsx` (flat cup), `ui/Art.tsx`; `public/` has only the app icons. None matches the reference illustration style |
| Data | RPC `my_dashboard`, `my_sessions`, `my_analytics`, `my_revision`, `my_insights`, `arena_home`, `my_exam_attempts`, `tournaments_list`, `my_quests`, `my_progression`; tables `exams`, `achievements`, `announcements` |
| Profile | `useMe()` from `useProfile` (name, avatar, level, targets, exam date) |
| Resume | `nextStep()` in `lib/next.ts` and `/session?id=` links |
| Responsive | Phone single column; 768 px and 1280 px grids; top navigation from 1024 px |

## 2. Reference analysis

Reference 852x1846. CSS px below are for a 393 px wide phone (divide image px by 2.168). The phone status bar and gesture line are not part of the app. Positions are read by eye, within a few px.

| Element | Image box (x, y) | CSS size | Appearance, colour, type, layering, light | Responsive rule |
|---|---|---|---|---|
| Background | full | full | Sky #A5D4FB to #BADBFC, clouds on top, waves at bottom #8BC7FB; lowest layer | Top and bottom art pinned, middle is gradient |
| Logo and wordmark | 86-280, 86-154 | 32 px circle | Violet #6341FC circle, white outline triangle; navy bold Bangla about 22 px | Fixed size |
| Bell, avatar | 653-804, 86-160 | 30, 32 px | White round button; violet avatar with navy swap badge | Pinned right |
| Greeting | 88-445, 170-244 | 2 lines | Navy 800 weight about 19 px; subtitle 10 px; hand after name | Name truncates |
| Header art | 450-760, 108-285 | 143x80 | Glass triangle behind books and cap, sprigs both sides, birds left | Scales with width, never covers text |
| Next Best Action | 65-795, 281-481 | 337x92 | Frosted pale blue #BFD8FC, white 2 px rim, radius about 16; violet pill; title 17 px bold; check line 9 px; cyan-blue gradient button | Title may wrap to 2 lines |
| Trophy | 610-730, 312-445 | 55x61 | Gold cup, navy base, laurel both sides, sparkles, glow ring | Right column, fixed |
| Stats (3) | 40-815, 501-589 | 118x41 each | Mint #CBF0F4, peach #FDE7D7, lilac #E7D9FD; round icon, label 9 px, value 16 px; faint chart art right | Three equal columns |
| Level card | 22-831, 608-786 | 373x82 | Navy #002561 with blue rim glow; cup, title 12 px, XP right, cyan bar #02C7D0 on #0E4594, chips, emblem | Chips wrap or scroll |
| Progress | 21-830, 808-1055 | 373x114 | Pale card #E8EEFC; rocket, title 14 px; segmented #014BDE; 7 columns, day pills; target right | Columns shrink; Month shows 4 |
| Today | 22-412, 1080-1264 | 180x85 | Navy #00326F, glowing rim; flame streak; big count; bar; calendar art | Half width |
| Recent tests | 424-829, 1078-1303 | 187x104 | Pale card, three rows with icon, two text lines, mint score or blue Resume pill | Half width |
| Calendar | 24-426, 1302-1459 | 185x72 | Pale card, seven day pills, today filled #003CAD, dots | Half width |
| Mastery | 437-830, 1320-1459 | 181x64 | Lavender #A79AFC gradient, star, (+) button, bar, chapters pill, open book | Half width |
| Side plants | edges | 28x70 | Leaf sprigs at left 1250-1380 and both sides 1470-1680 | Decorative, clipped at edges |
| Bottom navigation | 36-817, 1535-1687 | 360x61 | White-blue #DEE3F0 pill bar, raised violet #8444FB Practice circle in a curved cradle, Home on light blue #86C6FC pill, navy icons and labels | Fixed bottom, safe-area padding |

Composition: one illustration on the right of each large block, dark navy cards (Level, Today) giving rhythm against pale cards, violet and cyan reserved for actions.

## 3. Home component breakdown

HomeHeader (N01-N07, A01, A10) · NextActionCard (N09-N11, A04, A03) · StatTiles (N12, N13) · LevelPanel (N14-N16, A05, A04) · ProgressPanel (N17, N18, A09, A06) · TodayPanel (A08) · RecentTests (N19) · WeekCalendar (N20) · MasteryPanel (N21, A07) · HomeBackdrop (B01, B02, N24, A02, A03) · BottomNav (N22, N23).

## 4. Element decisions, asset inventory and grouping

| ID | Element | Where | Decision | Status |
|---|---|---|---|---|
| N01 | Logo mark | Header top-left | CSS circle gradient + SVG triangle | Exists (brand-mark); restyle |
| N02 | ত্রিভুজ wordmark | Header | Live text, system Bangla face, weight 800 | Exists |
| N03 | Bell button and unread dot | Header | Existing Bell component in a white round button | Exists |
| N04 | Avatar with switch badge | Header | Existing SpaceSwitcher / Avatar (photo, frame, accessory kept) | Exists |
| N05 | Glass triangle | Behind books | Inline SVG: stroked triangle with white-to-transparent gradients. Needs real translucency, which a keyed image cannot give | New SVG |
| N06 | Birds and underline swoosh | Header | Inline SVG paths | New SVG |
| N07 | Greeting and subtitle | Header | Live text. Subtitle is new fixed copy: Let's learn something amazing today! | Name exists |
| N08 | Frosted cards, borders, shadows | All cards | CSS gradient, 1-2px white border, layered box-shadow, backdrop-filter | Tokens exist; new values |
| N09 | NEXT BEST ACTION pill, bolt, check | NBA card | CSS pill + existing Icon bolt/check | Exists |
| N10 | Gradient Continue button | NBA card | CSS gradient #03C5DB to #018DD5 + SVG play and arrow | Exists as link; restyle |
| N11 | Sparkles and glow rings | Trophy, emblem, book | Inline SVG + CSS radial-gradient | New SVG |
| N12 | Stat round icons (check, target, clock) | Stats row | Gradient circle + existing Icon glyphs | Icons exist |
| N13 | Mini bars, trend arrow, hourglass | Stats row | Inline SVG with gradients. Decoration only (aria-hidden), not data | New SVG |
| N14 | XP bar, today bar, mastery bar | Level, Today, Mastery | CSS bars bound to real values | Exists |
| N15 | Achievement chips | Level card | CSS gradient chip + existing Glyph for the real badge (24 badge families) | Exists as text |
| N16 | Small star, flame, question, info, calendar icons | Various | Inline SVG with gradient fill | Mostly exists |
| N17 | Weekly/Month segmented control | Progress | CSS | Exists |
| N18 | Day columns, pills, dashed separators | Progress | CSS; heights from real answers | Exists |
| N19 | Test rows, stopwatch and cap icons, score/Resume pills | Recent tests | Existing SessionList data + gradient SVG icons | Data and links exist |
| N20 | Week calendar day pills | Calendar | CSS over existing WeekStrip data | Exists |
| N21 | Mastery expand (+) button | Mastery | Styled details/summary marker | Exists |
| N22 | Bottom bar with raised cradle | Navigation | CSS + SVG path for the bump; existing TABS list, labels, order, routes | Exists; restyle |
| N23 | Nav icons | Navigation | Existing paths; filled variants for the active state | Exists |
| N24 | Middle-page wave shapes and gradient | Background | CSS gradient + SVG waves between B01 and B02 | New |

### External assets (12)

| ID | Asset | Purpose | Master | Shown at (CSS px) | Destination | Priority | Prompt | Grouping | Status |
|---|---|---|---|---|---|---|---|---|---|
| A01 | Books with graduation cap | Hero illustration | 1536x1024 | 98x60 | `public/home/books-cap.webp` | P1 | P01 | Books and cap overlap, so they are one image. Triangle and leaves are separate layers for responsive placement. | waiting |
| A02 | Broad leaf cluster | Atmosphere | 1024x1536 | 32x65 | `public/home/leaf-corner.webp` | P2 | P02 | Single object | waiting |
| A03 | Upright leaf sprig | Reused foliage (mirrored and rotated in code) | 1024x1536 | 28x70 | `public/home/leaf-sprig.webp` | P1 | P03 | One sprig reused about ten times by mirroring, scaling and rotating | waiting |
| A04 | Gold trophy cup | Featured reward | 1024x1536 | 46x60 (also 22x28) | `public/home/trophy.webp` | P1 | P04 | Single object | waiting |
| A05 | Level emblem | Level badge | 1024x1024 | 60x58 | `public/home/level-emblem.webp` | P1 | P05 | Badge and gold laurel are one emblem | waiting |
| A06 | Target with arrow | Progress illustration | 1024x1024 | 55x60 | `public/home/target.webp` | P1 | P06 | Target, arrow and base are one image; leaves reuse A03 | waiting |
| A07 | Open book | Mastery illustration | 1536x1024 | 62x40 | `public/home/open-book.webp` | P1 | P07 | Single object | waiting |
| A08 | Glossy calendar tile | Today illustration | 1024x1024 | 32x37 | `public/home/calendar-glow.webp` | P2 | P08 | Single object | waiting |
| A09 | Rocket | Title icon | 1024x1024 | 23x21 | `public/home/rocket.webp` | P2 | P09 | Single object | waiting |
| A10 | Waving hand | Greeting accent | 1024x1024 | 21x21 | `public/home/waving-hand.webp` | P3 | P10 | Single object | waiting |
| B01 | Sky and clouds backdrop | Atmosphere | 1024x1024 | full width x ~370 | `public/home/bg-top.webp` | P1 | P01 | Single object | waiting |
| B02 | Waves backdrop | Atmosphere | 1536x1024 | full width x ~180 | `public/home/bg-bottom.webp` | P1 | P02 | Single object | waiting |

None of the 12 exists in the repository, and none can be drawn in CSS/SVG at this fidelity. No sprite sheet: generators place sheet cells unreliably, and separate files can be replaced one at a time.

**Reuse:** existing components, data, routes and icons are reused (table above). No existing image is reused except the app icons, which stay as they are. A03 is reused about ten times and A04 twice.

## 5. Generation prompts

Each block is complete; copy one block into the image tool. Attaching the reference screenshot as a style guide helps but is not required. Keep the file names (or tell me which is which).

### P01 · A01 Books with graduation cap → `books-cap.png`

```text
Create an image. Subject: a neat stack of three closed hardback books with a navy graduation cap resting on top. Bottom book: royal blue cover #1D5FD8, widest. Middle book: violet-blue #5B4BE0, slightly narrower. Top book: violet #7A5CF0, narrowest, offset a little left. White page edges are visible on the left-facing side; spines are blank with two thin lighter bands. The mortarboard cap is deep navy #14245C with a flat square board, sits slightly to the right on the top book, and has a golden-yellow tassel #F5B82E hanging down the right side. Camera: front view tilted so we look slightly down, about 15 degrees, with the books turned a few degrees to show depth. The group is wider than tall (about 1.6:1), centred, filling about 80% of the width. No leaves, no triangle, no table, no background scenery. Art style: bright, friendly, premium mobile education app illustration; glossy soft-3D look with rounded forms, smooth gradients, one soft key light from the upper left, gentle white rim highlights on upper-left edges, slightly darker same-hue shading on lower-right edges, no black outlines, no grain, no photographic texture. It must sit on a pale blue-and-white interface (#BADBFC to #E8EEFC) and belong to one set whose navy is #00326F, royal blue #014BDE, violet #6341FC, cyan #02C7D0. Must NOT appear: any text, letters, numbers, Bangla or Latin writing, logos, watermarks, signatures, UI cards, buttons, phone frames, people, drop shadow or floor shadow, outer glow or halo, extra objects not listed above, hard black lines, photorealism, clutter, blur, depth of field. Output: one PNG, 1536x1024 px, file name books-cap.png. Background: fully transparent (real alpha channel). If your tool cannot produce real transparency, fill the background with one perfectly flat, uniform green #00FF00 with no gradient, shadow, texture or colour spill onto the object, and do not use that colour anywhere on the object. Never draw a fake grey-and-white checkerboard. Edges must be crisp and smooth, fully closed, with no fringe, halo, jagged pixels, cut-off parts or semi-transparent smudges. Keep a clear empty margin of at least 6% on every side. Export at full resolution, sRGB, PNG, without upscaling artifacts.
```

### P02 · A02 Broad leaf cluster → `leaf-corner.png`

```text
Create an image. Subject: a cluster of five to six broad pointed oval leaves on short thin stems, growing from the LEFT edge of the composition and fanning up, right and down, like foliage peeking into a screen from the left side. Leaves are fresh deep green #1F8A70 to lighter teal-green #47B58C, each with a clear lighter centre vein and soft two-tone halves. Tall shape about 1:2. Stems start near the left margin. Flat front view. Only leaves and stems. Art style: bright, friendly, premium mobile education app illustration; glossy soft-3D look with rounded forms, smooth gradients, one soft key light from the upper left, gentle white rim highlights on upper-left edges, slightly darker same-hue shading on lower-right edges, no black outlines, no grain, no photographic texture. It must sit on a pale blue-and-white interface (#BADBFC to #E8EEFC) and belong to one set whose navy is #00326F, royal blue #014BDE, violet #6341FC, cyan #02C7D0. Must NOT appear: any text, letters, numbers, Bangla or Latin writing, logos, watermarks, signatures, UI cards, buttons, phone frames, people, drop shadow or floor shadow, outer glow or halo, extra objects not listed above, hard black lines, photorealism, clutter, blur, depth of field. Output: one PNG, 1024x1536 px, file name leaf-corner.png. Background: fully transparent (real alpha channel). If your tool cannot produce real transparency, fill the background with one perfectly flat, uniform magenta #FF00FF with no gradient, shadow, texture or colour spill onto the object, and do not use that colour anywhere on the object. Never draw a fake grey-and-white checkerboard. Edges must be crisp and smooth, fully closed, with no fringe, halo, jagged pixels, cut-off parts or semi-transparent smudges. Keep a clear empty margin of at least 6% on every side. Export at full resolution, sRGB, PNG, without upscaling artifacts.
```

### P03 · A03 Upright leaf sprig → `leaf-sprig.png`

```text
Create an image. Subject: one single upright, gently curving olive-like sprig: a thin stem rising from the bottom with nine to eleven small narrow pointed leaves arranged alternately on both sides and one leaf at the tip. The stem curves softly toward the right, so that a mirrored copy forms the other half of a laurel. Leaves blue-leaning green #2E8B7A to #5BB89A with a lighter centre vein. Flat front view. Only one sprig. Art style: bright, friendly, premium mobile education app illustration; glossy soft-3D look with rounded forms, smooth gradients, one soft key light from the upper left, gentle white rim highlights on upper-left edges, slightly darker same-hue shading on lower-right edges, no black outlines, no grain, no photographic texture. It must sit on a pale blue-and-white interface (#BADBFC to #E8EEFC) and belong to one set whose navy is #00326F, royal blue #014BDE, violet #6341FC, cyan #02C7D0. Must NOT appear: any text, letters, numbers, Bangla or Latin writing, logos, watermarks, signatures, UI cards, buttons, phone frames, people, drop shadow or floor shadow, outer glow or halo, extra objects not listed above, hard black lines, photorealism, clutter, blur, depth of field. Output: one PNG, 1024x1536 px, file name leaf-sprig.png. Background: fully transparent (real alpha channel). If your tool cannot produce real transparency, fill the background with one perfectly flat, uniform magenta #FF00FF with no gradient, shadow, texture or colour spill onto the object, and do not use that colour anywhere on the object. Never draw a fake grey-and-white checkerboard. Edges must be crisp and smooth, fully closed, with no fringe, halo, jagged pixels, cut-off parts or semi-transparent smudges. Keep a clear empty margin of at least 6% on every side. Export at full resolution, sRGB, PNG, without upscaling artifacts.
```

### P04 · A04 Gold trophy cup → `trophy.png`

```text
Create an image. Subject: one classic golden trophy cup with two curved handles, seen straight from the front with a very slight view from above. Bowl is rich yellow-gold #FFC533 with amber shading #E58E12 and a bright vertical highlight left of centre; rolled rim at the top; short stem with a round knot; square two-step base in deep navy #132B66 with a small blank gold plate on the front. Cup fills about 80% of the height, centred and symmetrical. The cup stands alone: no laurel, no leaves, no stars, no sparkles, no podium ring. Art style: bright, friendly, premium mobile education app illustration; glossy soft-3D look with rounded forms, smooth gradients, one soft key light from the upper left, gentle white rim highlights on upper-left edges, slightly darker same-hue shading on lower-right edges, no black outlines, no grain, no photographic texture. It must sit on a pale blue-and-white interface (#BADBFC to #E8EEFC) and belong to one set whose navy is #00326F, royal blue #014BDE, violet #6341FC, cyan #02C7D0. Must NOT appear: any text, letters, numbers, Bangla or Latin writing, logos, watermarks, signatures, UI cards, buttons, phone frames, people, drop shadow or floor shadow, outer glow or halo, extra objects not listed above, hard black lines, photorealism, clutter, blur, depth of field. Output: one PNG, 1024x1536 px, file name trophy.png. Background: fully transparent (real alpha channel). If your tool cannot produce real transparency, fill the background with one perfectly flat, uniform magenta #FF00FF with no gradient, shadow, texture or colour spill onto the object, and do not use that colour anywhere on the object. Never draw a fake grey-and-white checkerboard. Edges must be crisp and smooth, fully closed, with no fringe, halo, jagged pixels, cut-off parts or semi-transparent smudges. Keep a clear empty margin of at least 6% on every side. Export at full resolution, sRGB, PNG, without upscaling artifacts.
```

### P05 · A05 Level emblem → `level-emblem.png`

```text
Create an image. Subject: a hexagonal medal badge (pointed top and bottom) with a thick polished gold frame #FFC94A, an inner face of warm bronze-brown gradient #8A4A14 to #C97A1E, and one large raised five-pointed golden star in the centre with bevelled facets. Around the lower left and lower right, two symmetrical curved golden laurel branches with small leaves, open at the top. Front view, perfectly symmetrical and centred. It will be placed on dark navy #002561, so edges must be clean and bright. No shield behind it, no light rays, no sparkles. Art style: bright, friendly, premium mobile education app illustration; glossy soft-3D look with rounded forms, smooth gradients, one soft key light from the upper left, gentle white rim highlights on upper-left edges, slightly darker same-hue shading on lower-right edges, no black outlines, no grain, no photographic texture. It must sit on a pale blue-and-white interface (#BADBFC to #E8EEFC) and belong to one set whose navy is #00326F, royal blue #014BDE, violet #6341FC, cyan #02C7D0. Must NOT appear: any text, letters, numbers, Bangla or Latin writing, logos, watermarks, signatures, UI cards, buttons, phone frames, people, drop shadow or floor shadow, outer glow or halo, extra objects not listed above, hard black lines, photorealism, clutter, blur, depth of field. Output: one PNG, 1024x1024 px, file name level-emblem.png. Background: fully transparent (real alpha channel). If your tool cannot produce real transparency, fill the background with one perfectly flat, uniform magenta #FF00FF with no gradient, shadow, texture or colour spill onto the object, and do not use that colour anywhere on the object. Never draw a fake grey-and-white checkerboard. Edges must be crisp and smooth, fully closed, with no fringe, halo, jagged pixels, cut-off parts or semi-transparent smudges. Keep a clear empty margin of at least 6% on every side. Export at full resolution, sRGB, PNG, without upscaling artifacts.
```

### P06 · A06 Target with arrow → `target.png`

```text
Create an image. Subject: a round 3D archery target made of alternating royal blue #1466E8 and white rings with a blue bullseye, thick bevelled rim so it looks like a chunky disc, turned slightly to the left in three-quarter view, standing on a small shallow round pale-blue #CFE4FF base. One arrow with a blue shaft and two blue fletching fins is stuck in the exact centre and points out toward the upper right, extending beyond the disc. No leaves. Art style: bright, friendly, premium mobile education app illustration; glossy soft-3D look with rounded forms, smooth gradients, one soft key light from the upper left, gentle white rim highlights on upper-left edges, slightly darker same-hue shading on lower-right edges, no black outlines, no grain, no photographic texture. It must sit on a pale blue-and-white interface (#BADBFC to #E8EEFC) and belong to one set whose navy is #00326F, royal blue #014BDE, violet #6341FC, cyan #02C7D0. Must NOT appear: any text, letters, numbers, Bangla or Latin writing, logos, watermarks, signatures, UI cards, buttons, phone frames, people, drop shadow or floor shadow, outer glow or halo, extra objects not listed above, hard black lines, photorealism, clutter, blur, depth of field. Output: one PNG, 1024x1024 px, file name target.png. Background: fully transparent (real alpha channel). If your tool cannot produce real transparency, fill the background with one perfectly flat, uniform magenta #FF00FF with no gradient, shadow, texture or colour spill onto the object, and do not use that colour anywhere on the object. Never draw a fake grey-and-white checkerboard. Edges must be crisp and smooth, fully closed, with no fringe, halo, jagged pixels, cut-off parts or semi-transparent smudges. Keep a clear empty margin of at least 6% on every side. Export at full resolution, sRGB, PNG, without upscaling artifacts.
```

### P07 · A07 Open book → `open-book.png`

```text
Create an image. Subject: one open hardback book seen from a three-quarter view above, pages fanned in a gentle V, cream-white pages #FFF8EF with a few thin abstract pale grey lines that are clearly not letters, violet-blue cover #5B4BE0 visible around the edges, one thin violet bookmark ribbon. Wider than tall (about 1.6:1). It will sit on a lavender card #A79AFC. No leaves, no sparkles. Art style: bright, friendly, premium mobile education app illustration; glossy soft-3D look with rounded forms, smooth gradients, one soft key light from the upper left, gentle white rim highlights on upper-left edges, slightly darker same-hue shading on lower-right edges, no black outlines, no grain, no photographic texture. It must sit on a pale blue-and-white interface (#BADBFC to #E8EEFC) and belong to one set whose navy is #00326F, royal blue #014BDE, violet #6341FC, cyan #02C7D0. Must NOT appear: any text, letters, numbers, Bangla or Latin writing, logos, watermarks, signatures, UI cards, buttons, phone frames, people, drop shadow or floor shadow, outer glow or halo, extra objects not listed above, hard black lines, photorealism, clutter, blur, depth of field. Output: one PNG, 1536x1024 px, file name open-book.png. Background: fully transparent (real alpha channel). If your tool cannot produce real transparency, fill the background with one perfectly flat, uniform green #00FF00 with no gradient, shadow, texture or colour spill onto the object, and do not use that colour anywhere on the object. Never draw a fake grey-and-white checkerboard. Edges must be crisp and smooth, fully closed, with no fringe, halo, jagged pixels, cut-off parts or semi-transparent smudges. Keep a clear empty margin of at least 6% on every side. Export at full resolution, sRGB, PNG, without upscaling artifacts.
```

### P08 · A08 Glossy calendar tile → `calendar-glow.png`

```text
Create an image. Subject: one chunky 3D desk-calendar icon, front view: rounded square body with a bright cyan-to-royal-blue gradient frame #3FC8FF to #1466E8, two short rounded binder rings on top, a white-blue inner panel showing a 3 by 2 grid of six small rounded blue squares. Luminous glassy finish that reads well on dark navy #00326F. Art style: bright, friendly, premium mobile education app illustration; glossy soft-3D look with rounded forms, smooth gradients, one soft key light from the upper left, gentle white rim highlights on upper-left edges, slightly darker same-hue shading on lower-right edges, no black outlines, no grain, no photographic texture. It must sit on a pale blue-and-white interface (#BADBFC to #E8EEFC) and belong to one set whose navy is #00326F, royal blue #014BDE, violet #6341FC, cyan #02C7D0. Must NOT appear: any text, letters, numbers, Bangla or Latin writing, logos, watermarks, signatures, UI cards, buttons, phone frames, people, drop shadow or floor shadow, outer glow or halo, extra objects not listed above, hard black lines, photorealism, clutter, blur, depth of field. Output: one PNG, 1024x1024 px, file name calendar-glow.png. Background: fully transparent (real alpha channel). If your tool cannot produce real transparency, fill the background with one perfectly flat, uniform magenta #FF00FF with no gradient, shadow, texture or colour spill onto the object, and do not use that colour anywhere on the object. Never draw a fake grey-and-white checkerboard. Edges must be crisp and smooth, fully closed, with no fringe, halo, jagged pixels, cut-off parts or semi-transparent smudges. Keep a clear empty margin of at least 6% on every side. Export at full resolution, sRGB, PNG, without upscaling artifacts.
```

### P09 · A09 Rocket → `rocket.png`

```text
Create an image. Subject: one small cartoon rocket tilted 45 degrees flying toward the upper right: white-to-light-blue body, royal blue #1466E8 nose cone and fins, a round porthole with a violet ring, and a short orange-yellow flame at the lower left. Very simple chunky shapes that stay readable at 24 pixels. Centred, filling about 80% of the canvas. No smoke, no stars. Art style: bright, friendly, premium mobile education app illustration; glossy soft-3D look with rounded forms, smooth gradients, one soft key light from the upper left, gentle white rim highlights on upper-left edges, slightly darker same-hue shading on lower-right edges, no black outlines, no grain, no photographic texture. It must sit on a pale blue-and-white interface (#BADBFC to #E8EEFC) and belong to one set whose navy is #00326F, royal blue #014BDE, violet #6341FC, cyan #02C7D0. Must NOT appear: any text, letters, numbers, Bangla or Latin writing, logos, watermarks, signatures, UI cards, buttons, phone frames, people, drop shadow or floor shadow, outer glow or halo, extra objects not listed above, hard black lines, photorealism, clutter, blur, depth of field. Output: one PNG, 1024x1024 px, file name rocket.png. Background: fully transparent (real alpha channel). If your tool cannot produce real transparency, fill the background with one perfectly flat, uniform green #00FF00 with no gradient, shadow, texture or colour spill onto the object, and do not use that colour anywhere on the object. Never draw a fake grey-and-white checkerboard. Edges must be crisp and smooth, fully closed, with no fringe, halo, jagged pixels, cut-off parts or semi-transparent smudges. Keep a clear empty margin of at least 6% on every side. Export at full resolution, sRGB, PNG, without upscaling artifacts.
```

### P10 · A10 Waving hand → `waving-hand.png`

```text
Create an image. Subject: one cheerful cartoon waving hand, warm golden-yellow skin tone #FFC83D with amber shading like a glossy 3D emoji, open palm facing the viewer, fingers slightly spread, tilted about 20 degrees, with two short blue #3B82F6 motion arcs near the upper left fingertips. Original design, no arm, no sleeve. Readable at 22 pixels. Art style: bright, friendly, premium mobile education app illustration; glossy soft-3D look with rounded forms, smooth gradients, one soft key light from the upper left, gentle white rim highlights on upper-left edges, slightly darker same-hue shading on lower-right edges, no black outlines, no grain, no photographic texture. It must sit on a pale blue-and-white interface (#BADBFC to #E8EEFC) and belong to one set whose navy is #00326F, royal blue #014BDE, violet #6341FC, cyan #02C7D0. Must NOT appear: any text, letters, numbers, Bangla or Latin writing, logos, watermarks, signatures, UI cards, buttons, phone frames, people, drop shadow or floor shadow, outer glow or halo, extra objects not listed above, hard black lines, photorealism, clutter, blur, depth of field. Output: one PNG, 1024x1024 px, file name waving-hand.png. Background: fully transparent (real alpha channel). If your tool cannot produce real transparency, fill the background with one perfectly flat, uniform magenta #FF00FF with no gradient, shadow, texture or colour spill onto the object, and do not use that colour anywhere on the object. Never draw a fake grey-and-white checkerboard. Edges must be crisp and smooth, fully closed, with no fringe, halo, jagged pixels, cut-off parts or semi-transparent smudges. Keep a clear empty margin of at least 6% on every side. Export at full resolution, sRGB, PNG, without upscaling artifacts.
```

### P01 · B01 Sky and clouds backdrop → `bg-top.png`

```text
Create an image. Subject: an abstract soft sky background for the TOP of a mobile screen. Colour at the top edge is light sky blue #A5D4FB, becoming very pale blue-white in the middle and returning to flat #BADBFC along the whole bottom edge so it can blend into a solid colour. Soft rounded white cartoon clouds with gentle blue shading gather mainly on the left edge and the right third; a few large, very faint flowing wave ribbons cross diagonally. The central upper-left area stays calm and light because dark text goes there. No objects, no birds, no plants, no triangle, no sun. Art style: bright, friendly, premium mobile education app illustration; glossy soft-3D look with rounded forms, smooth gradients, one soft key light from the upper left, gentle white rim highlights on upper-left edges, slightly darker same-hue shading on lower-right edges, no black outlines, no grain, no photographic texture. It must sit on a pale blue-and-white interface (#BADBFC to #E8EEFC) and belong to one set whose navy is #00326F, royal blue #014BDE, violet #6341FC, cyan #02C7D0. Must NOT appear: any text, letters, numbers, Bangla or Latin writing, logos, watermarks, signatures, UI cards, buttons, phone frames, people, drop shadow or floor shadow, outer glow or halo, extra objects not listed above, hard black lines, photorealism, clutter, blur, depth of field. Output: one fully opaque PNG, 1024x1024 px, file name bg-top.png, sRGB, full bleed to all four edges, no border, no frame, no transparency, no banding (smooth gradients), no visible noise.
```

### P02 · B02 Waves backdrop → `bg-bottom.png`

```text
Create an image. Subject: an abstract decorative background for the BOTTOM of a mobile screen. The whole top edge is flat #BADBFC. Below it, three or four smooth layered horizontal waves flow across the full width, from very pale white-blue #DDEEFF to medium sky blue #8BC7FB at the bottom edge, with thin soft white crest highlights and a few small rounded white cloud puffs at the left and right. Calm and horizontally balanced; the middle band stays smooth because a navigation bar covers it. No objects, no plants, no water droplets. Art style: bright, friendly, premium mobile education app illustration; glossy soft-3D look with rounded forms, smooth gradients, one soft key light from the upper left, gentle white rim highlights on upper-left edges, slightly darker same-hue shading on lower-right edges, no black outlines, no grain, no photographic texture. It must sit on a pale blue-and-white interface (#BADBFC to #E8EEFC) and belong to one set whose navy is #00326F, royal blue #014BDE, violet #6341FC, cyan #02C7D0. Must NOT appear: any text, letters, numbers, Bangla or Latin writing, logos, watermarks, signatures, UI cards, buttons, phone frames, people, drop shadow or floor shadow, outer glow or halo, extra objects not listed above, hard black lines, photorealism, clutter, blur, depth of field. Output: one fully opaque PNG, 1536x1024 px, file name bg-bottom.png, sRGB, full bleed to all four edges, no border, no frame, no transparency, no banding (smooth gradients), no visible noise.
```

## 6. Directory, conversion and optimisation

```
public/home/            optimised WebP used by the app (12 files)
docs/home/              this specification and the JSON manifest
```
PNG masters stay outside the deployed site. On receipt: check size and alpha, remove the key colour if used, trim, resize to 3x the shown size, export WebP (quality about 85). Target: each cut-out under 40 KB, each backdrop under 90 KB, all together under 400 KB. Set width and height to avoid layout jumps; load backdrops and below-the-fold art lazily; art is decorative (`alt=""`). The service worker does not need changes.

## 7. Home implementation architecture

- Keep the data calls in `Home.tsx`; split the view into the components in section 3, styled in one scoped file (for example `app/home.css`) so other pages are untouched.
- Real values only: stats, XP, badges, bars, streak, tests, calendar, mastery. The numbers in the reference are examples.
- States to build: loading skeletons, no tests yet, no badges, no subjects, error, long names, long exam titles, every `nextStep` variant (same card and trophy).
- Weekly/Month toggle, Continue, See all, Resume, chip and card links keep their behaviour.

## 8. Navigation architecture

`shell/registry.ts` is not changed: same five items, labels, order, routes and active-tab rules. Only `BottomNav` styling changes (cradle, raised button, pill). The bar is shared, so this restyle shows on every student page unless you want it on Home only. From 1024 px the current top menu stays.

## 9. Responsive strategy

Design width 393 px, fluid from 360 to 430 px with `clamp()`. The two half-width rows stack to one column below 360 px or with large text. Tablet (768 px+) and desktop keep the current multi-column layout with the new card style. No screenshot is used as a background.

## 10. Preserving existing functionality

These are on Home today but not in the reference. Nothing is removed: they go below the reference area, or appear only when they have something to show, in the same card style: announcements, Practice/Revision/Exams buttons, install card, weekly target, exam countdown, scheduled exams, upcoming tournaments, exam results, "By topic" mastery link, badge count and XP streak bonus, level-up dialog.

## 11. Limitations and open decisions

Limitations
- The reference is a rendered picture. Generated assets will match the style closely but will not be pixel-identical.
- Much reference text is 8-10 CSS px. I recommend a minimum of 11 px, so the half-width cards will be a little taller than in the picture.
- Frosted glass and painted clouds will differ slightly between phones; fonts follow the phone.
- Achievement chips use flat icons on glossy chips, not 3D art: there are 24 badge families.
- Nothing has been built or tried on a device yet.

Decisions for you (my recommendation first)
1. New bottom bar on all student pages, or Home only? Recommend all pages, so it does not change as you move around.
2. The blue look is for Home only; other pages keep the current Navy + Pastel. Recommend Home first, other pages later if you like it.
3. Light theme gets this look; dark and AMOLED keep the current style. Recommend yes.
4. Calendar "See all" does not exist today. Recommend linking to /progress.
5. Extra Home items below the reference area (section 10). Recommend keeping them.

## 12. Asset completeness checklist

- [ ] A01 `books-cap.png` (1536x1024, transparent or key colour)
- [ ] A02 `leaf-corner.png` (1024x1536, transparent or key colour)
- [ ] A03 `leaf-sprig.png` (1024x1536, transparent or key colour)
- [ ] A04 `trophy.png` (1024x1536, transparent or key colour)
- [ ] A05 `level-emblem.png` (1024x1024, transparent or key colour)
- [ ] A06 `target.png` (1024x1024, transparent or key colour)
- [ ] A07 `open-book.png` (1536x1024, transparent or key colour)
- [ ] A08 `calendar-glow.png` (1024x1024, transparent or key colour)
- [ ] A09 `rocket.png` (1024x1024, transparent or key colour)
- [ ] A10 `waving-hand.png` (1024x1024, transparent or key colour)
- [ ] B01 `bg-top.png` (1024x1024, opaque)
- [ ] B02 `bg-bottom.png` (1536x1024, opaque)
