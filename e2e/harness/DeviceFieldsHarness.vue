<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  Form device fields in a real browser (?devicefields=1): a CnFormPage
  "Melding" with a signature, a spoken note and a position. The submit
  handler echoes the payload into #devicefields-result. See
  e2e/form-device-fields.e2e.js.
-->
<template>
	<div class="device-fields-harness">
		<CnFormPage
			:fields="fields"
			submitHandler="echoSubmit"
			:customComponents="customComponents"
			mode="public" />
		<pre data-testid="devicefields-result">{{ result ? JSON.stringify(result) : 'none' }}</pre>
	</div>
</template>

<script>
import CnFormPage from '../../src/components/CnFormPage/CnFormPage.vue'

export default {
	name: 'DeviceFieldsHarness',
	components: { CnFormPage },
	data() {
		return {
			result: null,
			fields: [
				{ key: 'handtekening', label: 'Handtekening', type: 'signature', allowDrawn: true },
				{ key: 'toelichting', label: 'Toelichting', type: 'audio', maxSeconds: 5 },
				{ key: 'positie', label: 'Positie', type: 'location', latField: 'lat', lngField: 'lng', accuracyField: 'nauwkeurigheid', allowMapPick: false },
			],

			customComponents: {
				echoSubmit: (formData) => {
					this.result = formData
				},
			},
		}
	},
}
</script>
