/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The data widget's inline picker reads an `optionsFrom` source, as the form
 * dialog does: an app that lets an administrator order a value list (OpenCatalogi's
 * Woo categories) saw its order in the edit dialog and the schema's enum order
 * in the inline picker. The source's labels name the stored code on display.
 *
 * @spec openspec/specs/form-dialog/spec.md#requirement-the-data-widgets-inline-picker-reads-an-optionsfrom-source
 */

import { mount } from '@vue/test-utils'
import CnObjectDataWidget from '@/components/CnObjectDataWidget/CnObjectDataWidget.vue'
import { loadOptionsFrom } from '@/utils/optionsFrom.js'

jest.mock('@/utils/optionsFrom.js', () => {
	const actual = jest.requireActual('@/utils/optionsFrom.js')
	return { ...actual, loadOptionsFrom: jest.fn() }
})

const schema = {
	title: 'Publication',
	properties: {
		title: { type: 'string', title: 'Title' },
		wooCategory: { type: 'string', title: 'Woo information category', enum: ['infocat001', 'infocat002', 'infocat003'] },
	},
}

const source = { url: '/apps/opencatalogi/api/woo/categories', responsePath: 'results', valueField: 'code', labelField: 'label' }

const stubs = {
	CnWidgetWrapper: { template: '<div><slot /></div>' },
	CnObjectMetadataModal: true,
	NcButton: true,
	NcSelect: true,
	NcTextField: true,
	NcCheckboxRadioSwitch: true,
	NcLoadingIcon: true,
	NcActions: true,
	NcActionButton: true,
}

function mountWidget(overrides) {
	return mount(CnObjectDataWidget, {
		propsData: { schema, objectData: { title: 'Besluit', wooCategory: 'infocat002' }, overrides },
		stubs,
	})
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('CnObjectDataWidget — optionsFrom on a field', () => {
	beforeEach(() => {
		loadOptionsFrom.mockReset()
	})

	it('offers the source\'s options in the source\'s order, once', async () => {
		loadOptionsFrom.mockResolvedValue([
			{ id: 'infocat003', label: 'Convenants' },
			{ id: 'infocat001', label: 'Wetten' },
		])
		const w = mountWidget({ wooCategory: { optionsFrom: source } })
		await flush()

		const field = w.vm.resolvedFields.find((f) => f.key === 'wooCategory')
		expect(field.widget).toBe('select')
		expect(w.vm.getSelectOptions(field)).toEqual([
			{ id: 'infocat003', label: 'Convenants' },
			{ id: 'infocat001', label: 'Wetten' },
		])
		expect(loadOptionsFrom).toHaveBeenCalledTimes(1)
		expect(loadOptionsFrom.mock.calls[0][0]).toEqual(source)
	})

	it('names the stored value with the source\'s label', async () => {
		loadOptionsFrom.mockResolvedValue([{ id: 'infocat002', label: 'Adviezen' }])
		const w = mountWidget({ wooCategory: { optionsFrom: source } })
		await flush()

		expect(w.text()).toContain('Adviezen')
		expect(w.text()).not.toContain('infocat002')
	})

	it('falls back to the enum when the source fails or gives nothing', async () => {
		loadOptionsFrom.mockRejectedValue(new Error('503'))
		const w = mountWidget({ wooCategory: { optionsFrom: source } })
		await flush()

		const field = w.vm.resolvedFields.find((f) => f.key === 'wooCategory')
		expect(w.vm.getSelectOptions(field).map((o) => o.id)).toEqual(['infocat001', 'infocat002', 'infocat003'])
	})

	it('reads nothing for a field without a source', async () => {
		mountWidget({})
		await flush()

		expect(loadOptionsFrom).not.toHaveBeenCalled()
	})
})

describe('CnObjectDataWidget — a picker that follows another field', () => {
	const mappingSchema = {
		title: 'Mapping',
		properties: {
			administration: { type: 'string', title: 'Administration' },
			account: { type: 'string', title: 'Account' },
		},
	}
	const accountSource = { register: 'finance', schema: 'account', filter: { administration: '@answer.administration' } }

	beforeEach(() => {
		loadOptionsFrom.mockReset()
		loadOptionsFrom.mockResolvedValue([{ id: 'a1', label: 'Bank' }])
	})

	const mountMapping = (objectData) => mount(CnObjectDataWidget, {
		propsData: { schema: mappingSchema, objectData, overrides: { account: { optionsFrom: accountSource } } },
		stubs,
	})

	it('offers only the rows of the administration the object holds', async () => {
		mountMapping({ administration: 'adm-1', account: 'a1' })
		await flush()

		expect(loadOptionsFrom).toHaveBeenCalledTimes(1)
		expect(loadOptionsFrom.mock.calls[0][0].filter).toEqual({ administration: 'adm-1' })
	})

	it('reads the list again when the administration changes', async () => {
		const w = mountMapping({ administration: 'adm-1', account: 'a1' })
		await flush()
		w.vm.dirtyFields = { administration: 'adm-2' }
		await flush()

		expect(loadOptionsFrom).toHaveBeenCalledTimes(2)
		expect(loadOptionsFrom.mock.calls[1][0].filter).toEqual({ administration: 'adm-2' })
	})

	it('leaves the filter out while the administration has no value', async () => {
		mountMapping({ account: 'a1' })
		await flush()

		expect(loadOptionsFrom.mock.calls[0][0].filter).toEqual({})
	})
})
