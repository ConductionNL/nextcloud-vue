<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2

  CnFormPage "Nieuwe klant" with Paste to fill (?smartpaste=1). A stub handler
  stands in for the service: it records what it was given and proposes four
  values, one of them for a field that is not allowed. The submit is echoed. `&public=1` mounts it as a public form.
-->
<template>
	<div class="smart-paste-harness">
		<CnFormPage
			:fields="fields"
			:smartPaste="smartPaste"
			:mode="mode"
			submitHandler="echoSubmit"
			:customComponents="customComponents" />
		<pre data-testid="sp-calls">{{ JSON.stringify(calls) }}</pre>
		<pre data-testid="sp-result">{{ result ? JSON.stringify(result) : 'none' }}</pre>
	</div>
</template>

<script>
import CnFormPage from '../../src/components/CnFormPage/CnFormPage.vue'

export default {
	name: 'SmartPasteHarness',
	components: { CnFormPage },
	data() {
		return {
			fields: [
				{ key: 'naam', type: 'string', label: 'Naam' },
				{ key: 'adres', type: 'string', label: 'Adres' },
				{ key: 'telefoon', type: 'string', label: 'Telefoon', validation: { pattern: '^[0-9 ]+$' } },
				{ key: 'opmerking', type: 'string', label: 'Opmerking' },
			],

			smartPaste: { enabled: true, fields: ['naam', 'adres', 'telefoon'], hint: 'Paste the customer\'s email.', handler: 'fillCustomer' },
			// `&public=1` renders the same form as a public one, which never offers it.
			mode: window.location.search.includes('public=1') ? 'public' : 'create',
			calls: [],
			result: null,
			customComponents: {
				fillCustomer: async (text, fields) => {
					this.calls.push({ text, fields: fields.map((f) => f.key) })
					return { values: { naam: 'Ines de Vries', adres: 'Kerkstraat 1, Zuiddrecht', telefoon: '030 123 4567', opmerking: 'not allowed' } }
				},

				echoSubmit: (formData) => {
					this.result = formData
				},
			},
		}
	},
}
</script>
