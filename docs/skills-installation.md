# Liquid Glass UI installation

Installed the upstream Liquid Glass UI skill in `.agents/skills/liquid-glass/` on 2026-12-08. The three files match the upstream Git blob IDs. The source revision and SHA-256 checksums are recorded in `skills-lock.json`.

The requested Skills CLI could not resolve the npm registry in this environment. The same upstream files were retrieved directly from GitHub and copied into the project skill directory.

BulkPlan uses GlassLens, RangeSlider, GlassCard, GlassLayer, GlassInput, GlassDateReel, GlassSelect, Switch, Checkbox and GlassSlideToConfirm from the same pinned revision. The vendored controls match the pinned upstream files apart from GlassLens and its renderer. BulkPlan adds optional lens geometry, spring tuning, cached track textures and a pixel-density cap for the dock and Home tracks. The app adds React and UI SDK as build dependencies and bundles them for offline use. Theme colour, control spacing, navigation and persistence are connected in the PWA adapter.
