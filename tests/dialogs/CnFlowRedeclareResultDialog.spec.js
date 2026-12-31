/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The per-flow result of a bulk runAs take-over names each flow and says
 * whether it was taken over or refused, with the server's reason.
 */
import { mount } from '@vue/test-utils'
import CnFlowRedeclareResultDialog from '../../src/dialogs/CnFlowRedeclareResultDialog.vue'

describe('CnFlowRedeclareResultDialog', () => {
	it('lists taken over and refused flows by name, with the reason', () => {
		const wrapper = mount(CnFlowRedeclareResultDialog, {
			propsData: {
				flows: [{ uuid: 'a', name: 'Nightly import' }, { uuid: 'c', name: 'Hourly sync' }],
				results: [
					{ flow: 'a', status: 'ok', reason: null, detail: null },
					{ flow: 'c', status: 'refused', reason: 'no-grant', detail: 'ruben holds no grant to act as svc.' },
				],
			},
			stubs: { CnDialog: { template: '<div><slot /><slot name="actions" /></div>' }, NcButton: { template: '<button><slot /></button>' } },
		})

		const rows = wrapper.findAll('[data-testid="flow-redeclare-result-row"]')
		expect(rows).toHaveLength(2)
		expect(rows.at(0).text()).toContain('Nightly import')
		expect(rows.at(0).text()).toContain('Taken over')
		expect(rows.at(1).text()).toContain('Hourly sync')
		expect(rows.at(1).text()).toContain('ruben holds no grant to act as svc.')
	})
})
