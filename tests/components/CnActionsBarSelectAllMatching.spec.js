/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnActionsBar's selection strip offers "Select all N matching" and the way
 * back to the page selection.
 *
 * @spec openspec/changes/index-bulk-edit-and-transitions/specs/index-page/spec.md#requirement-select-all-matching-hands-the-query-to-the-bulk-job
 */
import { mount } from '@vue/test-utils'
import CnActionsBar from '../../src/components/CnActionsBar/CnActionsBar.vue'

const stubs = {
	NcActions: { template: '<div class="nc-actions-stub"><slot /></div>' },
	NcActionButton: { template: '<button><slot /></button>', props: ['disabled', 'title'] },
	NcActionSeparator: { template: '<hr />' },
	NcButton: { template: '<button class="nc-button-stub" @click="$emit(\'click\')"><slot /></button>', props: ['type', 'disabled', 'variant'], emits: ['click'] },
	NcCheckboxRadioSwitch: { template: '<div><slot /></div>' },
	NcLoadingIcon: { template: '<div />' },
	CnIcon: { template: '<span />', props: ['name', 'size'] },
}

const PAGE = Array.from({ length: 25 }, (_, i) => `p-${i + 1}`)

/**
 * @param {object} props More props.
 * @return {object} The bar.
 */
function bar(props) {
	return mount(CnActionsBar, { props: { selectable: true, selectedIds: PAGE, objectCount: 25, ...props }, global: { stubs } })
}

describe('CnActionsBar select all matching', () => {
	it('offers the whole result when the host says how many match', async () => {
		const w = bar({ allMatchingTotal: 260 })
		const offer = w.get('[data-testid="cn-select-all-matching"]')

		expect(offer.text()).toBe('Select all 260 matching')
		await offer.trigger('click')
		expect(w.emitted('select-all-matching')).toHaveLength(1)
	})

	it('offers nothing when the host passes no total', () => {
		expect(bar({}).find('[data-testid="cn-select-all-matching"]').exists()).toBe(false)
	})

	it('reads "All N matching selected" with a way back once widened', async () => {
		const w = bar({ allMatchingTotal: 260, allMatchingSelected: true })

		expect(w.get('.cn-actions-bar__selection-count').text()).toBe('All 260 matching selected')
		expect(w.find('[data-testid="cn-select-all-matching"]').exists()).toBe(false)
		await w.get('[data-testid="cn-select-page-only"]').trigger('click')
		expect(w.emitted('select-page-only')).toHaveLength(1)
	})
})
