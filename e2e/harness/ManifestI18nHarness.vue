<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  A whole app from a manifest written in Dutch with English labels
  (?manifesti18n=1, manifest-i18n-labels task 5). The real CnAppRoot gets
  `language="en"` (or `&lang=<code>`) and a router built from the manifest's pages, so an index,
  a detail and a form page render through CnPageRenderer exactly as in an app.
  The spec answers OpenRegister's object API.
-->
<template>
	<CnAppRoot
		:manifest="manifest"
		appId="vergunningen"
		:language="language"
		:requiresApps="[]"
		:supportDialog="false"
		:translate="(text) => text" />
</template>

<script>
import CnAppRoot from '../../src/components/CnAppRoot/CnAppRoot.vue'
import { MANIFEST } from './manifestI18nManifest.js'

export default {
	name: 'ManifestI18nHarness',
	components: { CnAppRoot },
	data() {
		// `?manifesti18n=1&lang=nl` shows the source language; English otherwise.
		const lang = new URLSearchParams(window.location.search).get('lang')
		return { manifest: MANIFEST, language: lang || 'en' }
	},
}
</script>
