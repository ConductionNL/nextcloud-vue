<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  The AI companion on a page it does not own (?aiwindow=1, chat-window-from-hex):
  a full-viewport "editor" with its own toolbar and a zoom control in the corner,
  and none of Nextcloud's app-content layout (#app-content, NcContent). The
  corner comes from `&corner=bottom-left` and friends; the spec answers the
  health probe and the panel's reads.
-->
<template>
	<div class="ai-window-host">
		<div class="ai-window-host__toolbar">
			Editor toolbar
		</div>
		<div class="ai-window-host__sheet">
			A third-party document
		</div>
		<div class="ai-window-host__zoom">
			100%
		</div>
		<CnAiCompanion :position="corner" />
	</div>
</template>

<script>
import CnAiCompanion from '../../src/components/CnAiCompanion/CnAiCompanion.vue'

export default {
	name: 'AiWindowHarness',
	components: { CnAiCompanion },
	data() {
		const match = typeof window !== 'undefined' && window.location.search.match(/corner=([a-z-]+)/)
		return { corner: match ? match[1] : 'bottom-right' }
	},
}
</script>

<style scoped>
.ai-window-host {
	position: fixed;
	inset: 0;
	background: #e8e8e8;
	font-family: sans-serif;
}

.ai-window-host__toolbar {
	height: 48px;
	background: #446e9b;
	color: #fff;
	padding: 12px;
}

.ai-window-host__sheet {
	margin: 24px auto;
	width: 600px;
	height: 70vh;
	background: #fff;
	padding: 24px;
}

.ai-window-host__zoom {
	position: fixed;
	right: 8px;
	bottom: 4px;
	font-size: 12px;
}
</style>
