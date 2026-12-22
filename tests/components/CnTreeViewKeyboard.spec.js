/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 */

import { mount } from '@vue/test-utils'
import CnTreeView from '../../src/components/CnTreeView/CnTreeView.vue'

const nodes = [
	{ id: 'org', label: 'Organisation', children: [{ id: 'hr', label: 'HR' }, { id: 'it', label: 'IT' }] },
	{ id: 'board', label: 'Board' },
]

/**
 * A focusable tree, attached so focus can be read off the document.
 *
 * @param {Array} expandedIds The open branches.
 * @return {object} The wrapper.
 */
function mountTree(expandedIds = []) {
	return mount(CnTreeView, {
		propsData: { nodes, expandedIds, focusableRows: true },
		attachTo: document.body,
	})
}

/**
 * The row of one node.
 *
 * @param {object} wrapper The tree.
 * @param {string} id The node id.
 * @return {object} The row wrapper.
 */
function row(wrapper, id) {
	return wrapper.find(`[data-node-id="${id}"] > .cn-tree-node__row`)
}

describe('CnTreeView keyboard (WAI-ARIA tree)', () => {
	it('Right on a closed branch opens it, Left on an open branch closes it', async () => {
		const wrapper = mountTree()
		await row(wrapper, 'org').trigger('keydown', { key: 'ArrowRight' })
		expect(wrapper.emitted('update:expanded-ids').at(-1)[0]).toEqual(['org'])

		await wrapper.setProps({ expandedIds: ['org'] })
		await row(wrapper, 'org').trigger('keydown', { key: 'ArrowLeft' })
		expect(wrapper.emitted('update:expanded-ids').at(-1)[0]).toEqual([])
		wrapper.unmount()
	})

	it('Right on an open branch moves to its first child, Left on a child moves to the parent', async () => {
		const wrapper = mountTree(['org'])
		await row(wrapper, 'org').trigger('keydown', { key: 'ArrowRight' })
		expect(document.activeElement).toBe(row(wrapper, 'hr').element)

		await row(wrapper, 'hr').trigger('keydown', { key: 'ArrowLeft' })
		expect(document.activeElement).toBe(row(wrapper, 'org').element)
		wrapper.unmount()
	})

	it('Down and Up move between visible rows; Home and End go to the ends', async () => {
		const wrapper = mountTree(['org'])
		await row(wrapper, 'org').trigger('keydown', { key: 'ArrowDown' })
		expect(document.activeElement).toBe(row(wrapper, 'hr').element)
		await row(wrapper, 'it').trigger('keydown', { key: 'ArrowDown' })
		expect(document.activeElement).toBe(row(wrapper, 'board').element)
		await row(wrapper, 'board').trigger('keydown', { key: 'ArrowUp' })
		expect(document.activeElement).toBe(row(wrapper, 'it').element)
		await row(wrapper, 'it').trigger('keydown', { key: 'Home' })
		expect(document.activeElement).toBe(row(wrapper, 'org').element)
		await row(wrapper, 'org').trigger('keydown', { key: 'End' })
		expect(document.activeElement).toBe(row(wrapper, 'board').element)
		wrapper.unmount()
	})

	it('Enter still selects, and rows without focusableRows ignore the keys', async () => {
		const wrapper = mountTree()
		await row(wrapper, 'board').trigger('keydown', { key: 'Enter' })
		expect(wrapper.emitted('select')[0][0]).toMatchObject({ id: 'board' })

		const plain = mount(CnTreeView, { propsData: { nodes } })
		await plain.find('[data-node-id="org"] > .cn-tree-node__row').trigger('keydown', { key: 'ArrowRight' })
		expect(plain.emitted('update:expanded-ids')).toBeUndefined()
		wrapper.unmount()
	})
})
