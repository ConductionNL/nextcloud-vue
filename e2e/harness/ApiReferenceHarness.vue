<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnApiReference over the vergunningen fixture (?apiref=1). The fixture names an
  external `$ref` (example.org/bag.json) and an image in a description
  (example.org/p.png): the spec records every request and expects none of them.
-->
<template>
	<div class="api-reference-harness">
		<CnApiReference :document="document" downloadName="vergunningen-1.4.0" />
	</div>
</template>

<script>
import CnApiReference from '../../src/components/CnApiReference/CnApiReference.vue'
import fixture from '../../tests/fixtures/openapi/vergunningen.oas.json'

export default {
	name: 'ApiReferenceHarness',
	components: { CnApiReference },
	data() {
		return { document: JSON.parse(JSON.stringify(fixture)) }
	},
}
</script>
