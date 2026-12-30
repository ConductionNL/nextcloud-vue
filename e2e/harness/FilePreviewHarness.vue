<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnFilesCard on a page without the Nextcloud Viewer (?filepreview=1), as the
  public runtime renders it. The spec answers the file list and the files.
-->
<template>
	<div class="file-preview-harness" style="width: 520px">
		<CnFilesCard register="publicaties" schema="publicatie" objectId="pub-1" />
	</div>
</template>

<script>
import CnFilesCard from '../../src/components/CnFilesCard/CnFilesCard.vue'

export default {
	name: 'FilePreviewHarness',
	components: { CnFilesCard },
	created() {
		// The public runtime loads no Viewer.
		if (window.OCA) {
			delete window.OCA.Viewer
		}
	},
}
</script>
