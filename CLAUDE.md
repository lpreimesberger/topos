<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
# Topos

Web UI for Binaric bundles. Phase 1 is a static, read-only browser: it loads the compiler's graph JSON (`binaric bundle inspect <file.bnr> --graph-json`, schema v1) and renders cells as a navigable graph with readable s-expr ("readout") views. Phase 2 couples it to the compiler as an editor. JavaScript/TypeScript only; the compiler (`binaric`, on PATH) is ours, so missing graph data gets fixed there rather than hacked around here.

Vocabulary: **bundle** = `.bnr`, **graph** = the JSON dump, **cell** = a subgraph, **sealed cell** = an imported signed library cell/contract (immutable). Use these words in UI copy and code. See `design-system/topos/MASTER.md` §1.

## Design system: SEALED

`design-system/topos/MASTER.md` and `design-system/topos/tokens.css` are sealed (v1.2, 2026-12-19).

- Every UI must follow MASTER.md. Components use only the semantic `--tp-*` tokens.
- Do **not** edit, regenerate (`--persist --force`), or "improve" the sealed files unless the user explicitly approves that specific change in the current conversation. Propose changes in chat instead.
- Check integrity before UI work: `sha256sum -c design-system/topos/SEAL.sha256`. If it fails, stop and tell the user.
- After an approved change: bump the version line in MASTER.md, then re-seal with
  `sha256sum design-system/topos/MASTER.md design-system/topos/tokens.css > design-system/topos/SEAL.sha256`.
- View-specific deviations go in `design-system/topos/pages/<view>.md` (override pattern from the ui-ux-pro-max skill), and those also need user approval.
- Alternate themes live in `design-system/topos/themes/*.css` and may only override `--tp-*` tokens. `phosphor.css` is a future option and is not active.
