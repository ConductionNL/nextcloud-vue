<!--
  SPDX-FileCopyrightText: 2026 Conduction B.V.
  SPDX-License-Identifier: EUPL-1.2
-->
<template>
	<div style="max-width: 900px; padding: 20px;">
		<CnJourney :journey="journey" runId="run-review" />
	</div>
</template>

<script>
// CnJourney resumed on its review step (the run API is answered by the spec
// through page.route), with a list answer of two products that a repeating
// write files as two requests of different types.
import CnJourney from '../../src/components/CnJourney/CnJourney.vue'

const items = {
	properties: {
		product: { title: 'Product', options: [{ value: 'pv', label: 'Parkeervergunning' }, { value: 'ac', label: 'Afvalcontainer' }] },
		kenteken: { title: 'Kenteken' },
	},
}

export default {
	name: 'JourneyReviewHarness',
	components: { CnJourney },
	data() {
		return {
			journey: {
				id: 'multi',
				steps: [
					{ id: 'list', type: 'form', title: 'Products', form: { fields: [{ key: 'producten', type: 'json', label: 'Products', items }] } },
					{
						id: 'check',
						type: 'review',
						title: 'Check',
						writes: [{ forEach: 'producten', targetBy: 'product', targets: { pv: { typeValue: 'PV' }, ac: { typeValue: 'AC' } } }],
					},
				],
			},
		}
	},
}
</script>
