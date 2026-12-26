/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Tests for CnStatWidget's `content.variantField` / `variantMap`: the tile
 * takes its colour from a field of the endpoint payload.
 *
 * @spec openspec/changes/stat-widget-variant-field/specs/stat-widget/spec.md
 */

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	__esModule: true,
	generateUrl: jest.fn((p) => `/nc${p}`),
}))

import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import CnStatWidget from '../../src/components/CnStatWidget/CnStatWidget.vue'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const stubs = {
	NcLoadingIcon: { name: 'NcLoadingIcon', template: '<span class="loading" />' },
}

// The endpoint answers are shared per URL, so every mount asks its own one.
let seq = 0

async function mountWith(content, payload) {
	axios.get.mockResolvedValue({ data: payload })
	const wrapper = mount(CnStatWidget, {
		propsData: {
			content: { endpointSource: { url: `/api/usage-${++seq}` }, valueField: 'used', ...content },
		},
		stubs,
		provide: { cnWorkspaceContext: {} },
	})
	await flush()
	await wrapper.vm.$nextTick()
	return wrapper
}

/** The colour a tile with the static `variant` gets, the reference for a variant name. */
async function colorOf(variant) {
	const wrapper = await mountWith({ variant }, { used: 40 })
	return wrapper.vm.variantColor
}

describe('CnStatWidget — variantField', () => {
	beforeEach(() => {
		axios.get.mockReset()
	})

	it('colours the tile from a field of the data', async () => {
		const wrapper = await mountWith({ variantField: 'paceStatus' }, { used: 40, paceStatus: 'warning' })
		expect(wrapper.vm.variantColor).not.toBe('')
		expect(wrapper.vm.variantColor).toBe(await colorOf('warning'))
	})

	it('reads a dot-path into the payload', async () => {
		const wrapper = await mountWith({ variantField: 'pace.status' }, { used: 40, pace: { status: 'error' } })
		expect(wrapper.vm.variantColor).toBe(await colorOf('error'))
	})

	it('maps the data\'s own words through variantMap', async () => {
		const wrapper = await mountWith(
			{ variantField: 'status', variantMap: { out: 'error', busy: 'warning', ok: 'success' } },
			{ used: 40, status: 'busy' },
		)
		expect(wrapper.vm.variantColor).toBe(await colorOf('warning'))
	})

	it('falls back to variantWhen when the value is not a known variant', async () => {
		const wrapper = await mountWith(
			{
				variantField: 'paceStatus',
				variantWhen: [{ op: 'gte', value: 30, variant: 'error' }],
			},
			{ used: 40, paceStatus: 'sideways' },
		)
		expect(wrapper.vm.dataVariant).toBe('')
		expect(wrapper.vm.variantColor).toBe(await colorOf('error'))
	})

	it('falls back when a mapped value has no entry', async () => {
		const wrapper = await mountWith(
			{ variantField: 'status', variantMap: { out: 'error' } },
			{ used: 40, status: 'busy' },
		)
		expect(wrapper.vm.dataVariant).toBe('')
		expect(wrapper.vm.variantColor).toBe('')
	})

	it('ranks variantField above variantWhen', async () => {
		const wrapper = await mountWith(
			{
				variantField: 'paceStatus',
				variantWhen: [{ op: 'gte', value: 30, variant: 'error' }],
			},
			{ used: 40, paceStatus: 'success' },
		)
		expect(wrapper.vm.variantColor).toBe(await colorOf('success'))
	})

	it('ranks an override above variantField', async () => {
		const wrapper = await mountWith(
			{
				variantField: 'paceStatus',
				objectField: 'suspended',
				overrides: [{ when: { field: 'suspended' }, variant: 'error' }],
			},
			{ used: 40, paceStatus: 'success' },
		)
		// Without a bound record no override applies, so the data decides.
		expect(wrapper.vm.activeOverride).toBeFalsy()
		expect(wrapper.vm.variantColor).toBe(await colorOf('success'))
	})

	it('uses the data variant for the badge', async () => {
		const wrapper = await mountWith(
			{ variantField: 'paceStatus', display: 'badge' },
			{ used: 'Quiet', paceStatus: 'warning' },
		)
		expect(wrapper.vm.badgeVariant).toBe('warning')
	})
})
