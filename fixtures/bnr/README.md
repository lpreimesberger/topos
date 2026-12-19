<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
# Compiler fixtures

Every `*.bnr` here is exported with `binaric bundle inspect --graph-json` by
the release workflow, using the compiler release under test, and then checked by
`src/test/compiler-contract.test.ts`. The `hello_world.bnr` published with each
binaric release is always checked as well.

Add a bundle here when it exercises something the others don't (sealed
packages, hardware contracts, loops, large graphs).
