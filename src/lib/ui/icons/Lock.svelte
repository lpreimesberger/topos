<!--
SPDX-License-Identifier: MIT
SPDX-FileCopyrightText: Copyright (c) 2026 Creative Artistic Technology (CAT) Camp, Lee Preimesberger
-->
<script lang="ts">
  let { size = 12 }: { size?: number } = $props()
</script>

<svg class="lock" width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
  <rect x="2" y="5.5" width="8" height="6" rx="1" fill="currentColor" />
  <path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" fill="none" stroke="currentColor" stroke-width="1.4" />
</svg>

<style>
  .lock { flex: none; vertical-align: -1px; }
</style>
