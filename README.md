# BulkPlan

An iPhone-first lean-bulk nutrition and weight tracking app. Repository: niklausyu99/gym-bulk-plan.

## Development

Run `npm install` and `npm run dev` for the local preview at http://127.0.0.1:8765. The build bundles the Liquid Glass controls with React and UI SDK so the browser can use them offline. Product content lives in content/ and development archives in docs/sources. Local records remain available offline. Optional GitHub synchronization stores records in a separately authorized private repository. Export before moving from a local origin to the hosted app.

## Standalone package

Run `npm run build`. This generates the product content and offline resource list, then copies only runtime files to dist/. Serve dist/ from an HTTPS host for phone installation. It does not include Skills, audits, source archives, prompts, tests or development instructions. Build output is not proof of deployment or final acceptance.

## Current status

0.16.3 adds NOW Brewer's Yeast (3 tablets a time, up to three times a day) and TenneLady beetroot powder (5 g a day, package serving not confirmed) to the daily supplements; both count from 2026-12-15, so earlier days keep their five-item total. Label energy, protein and carbohydrate of a supplement now join the daily totals as well as fat. The six Diet tabs sit in two fixed rows instead of a sideways scroller, and neither they nor the food filter follow the finger. The date sheet opens on the chosen date without spinning in. Condensed milk is part of the default Blend, so every ingredient starts included.

0.16.2 keeps the app a fixed canvas: pinch and double-tap zoom are disabled, so pages and sheets can no longer be dragged sideways. Glass buttons only melt into glass on the same layer, so page buttons behind an open sheet no longer leave a dark blob on its buttons. The relative slider steps by 1 when its input has no step, which removes the black rectangle while dragging. Form fields use tinted GlassInput with the documented field glass, so a sheet's fields no longer show the page behind the dialog. Sheets rise above the keyboard, the dock hides while typing, and opening a sheet no longer rings its close button. The Blend's protein is now Rule 1 Whey Protein (Chocolate Peanut Butter, 35.5 g scoop: 140 kcal, P24, C5, F2.5) with its own icon; MMX Absolute Whey stays in `archivedIngredients` with its original icon for a later switch back. Eaten Blend days keep their recorded nutrition.
0.15.0 adds Settings → Appearance → Glass effect, a per-device Clear-to-Tinted slider (default leans clear) for cards, dock, header and notices. The ground is a near-black backdrop with still, soft brand-colour blooms; cards are a lighter frosted layer in front of it. The dock follows a light frosted bar whose selected pill is a slightly deeper overlapping sheet of glass, and the held or travelling lens on the dock and Home choices grows past its track. The header is part of the page at the top, slides away when scrolling down and returns as glass when scrolling up. Notices are a centred capsule of clear, slightly dark glass that refracts the page behind it, without a closing full stop, and rise in and fade out; the held lenses show stronger colour dispersion; page changes lift the new content in. Food search also covers My Foods, and a search in Usual or More lists matching saved foods first.

0.14.10 reuses the dock and Home lens textures during motion. The Home choices update in place and tint the covered labels lime until release.

0.14.9 tunes the dock lens from an iPhone recording, adds a shared sliding selection to each Home choice, and restores the sticky header’s transparency. Food and Blend controls finish their checked or switched animation before the containing view redraws. Text and numeric forms use GlassInput. The resting dock highlight is inset from the bar edge. The pantry and purchase receipt use relative sliders, dates use Date Reel, and meal sides use GlassSelect.

0.13.1 repairs the mobile review findings: daily/history styles stay independent of archived training; the nutrition shortcut floats above navigation and stays visible while scrolling; larger text reflows; field errors remain beside their inputs; redraws preserve focus; common touch targets are enlarged.

BulkPlan 0.13.1 temporarily withdraws all workout pages and actions at the user's request. Home now starts with today's eating arrangement; navigation contains Today, Nutrition, Progress and More. Progress and history show nutrition and weight. Workout links return Home. Training/rest-day nutrition targets remain manually selectable, independent of the archived PPL cursor; new days use the most recent dietary day type, without copying eaten records.

The full pre-withdrawal app is preserved on `archive/training-v0.12.1` at commit `62800a79630fee064ed4774667b5565b88be18b4`. Workout modules, content and assets also remain in this repository, but the active runtime does not load workout views, muscle diagrams or exercise demonstrations. Prior workout records, drafts and timers remain in local/private backups without being advanced or edited. The original 677 MP4s remain on `exercise-media`. See docs/training-archive.md before restoring the feature.

Today’s list edits chicken portions by weight and sides by dropdown. My Foods keeps reusable entries and preserves earlier food logs when a saved entry is changed or deleted. Home shows unrecorded supplements for the current day. Consumed food retains nutrient snapshots. Existing meal records migrate without changing their totals. The header reports verified synchronization, pending work or an actionable error; offline browsing and local data are distinct from cloud synchronization.

Project Skills remain in .agents/skills. DESIGN.md records the current direction. Developer reports, research, source files and Skills are excluded from the runtime package. See docs/PROJECT_STATUS.md and outputs/BulkPlan更新-2026-11-01/更新与跟进.md for scope and verification limits.

## Hosted app and private records

Open https://niklausyu99.github.io/gym-bulk-plan/ on iPhone Safari. GitHub Actions builds and tests the runtime-only dist/ package, then publishes it through GitHub Pages.

Personal records belong in the private niklausyu99/bulkplan-private-data repository, never the public app repository. Connect in More → Records and backup using a fine-grained token restricted to that private repository, with Contents read/write. The phone saves records locally first and automatically backs them up to the private repository when online. The app verifies that the repository is private and uses conditional writes. In Records and backup → Restore backup, choose a recent cloud sync point or a saved local copy and confirm to replace the phone’s current records. A blank phone can connect without replacing an existing cloud backup. Tokens are not included in data backups or source. Optional keep-connected stores the token in this browser; disconnect removes it.

Existing local preview records do not migrate across origins automatically. Export there, import on the hosted app, then connect. A created private repository alone does not mean personal records have already uploaded.

## Daily supplements

Nutrition → Supplements records actual daily use for the configured products. Fish oil supports one or two softgels and brewer's yeast one to three servings of 3 tablets; other daily doses are reversible checks. A product with a `since` date counts from that day on. Each dated record preserves its ingredient amounts and label source. Supplement-derived micronutrients are shown separately from food, whose micronutrients are not fully covered. Only explicitly labelled fish-oil and brewer's-yeast energy and macros join the daily food totals. Records participate in backups and private sync, including manually selected restore points. Reference labels, elemental-mineral conversions and timing evidence are in `outputs/每日补充剂-2026-11-01/服用安排与营养依据.md`.

## Food art, combined micronutrients and composition input

A shared family of65 transparent256px WebP food icons covers pantry, recipes and food choices; originals, prompts and crop evidence stay outside the runtime. Grapes are a usual food and pineapple an optional library food. The daily micronutrient view sums actually eaten foods, the recorded Blend and supplements, with source-specific limits and explicit missing branded-food data. It uses male19–30 DRI references and the labelled EFSA2023 B6 limit. It cannot establish that an incomplete food log is safe or diagnose deficiencies. Chinese composition defers input processing and full renders until commitment. Token setup links to GitHub's fine-grained token form and explains private-repository-only Contents access.
