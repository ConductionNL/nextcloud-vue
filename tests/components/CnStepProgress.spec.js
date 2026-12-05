/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Step progress: "Step 4 of 5" with a dot per step, as a table cell
 * (`widget: "steps"`) and as a detail header chip (`format: "steps"`). The
 * dots are decoration; one sentence carries the facts (WCAG 1.4.1).
 *
 * @spec openspec/changes/step-progress/specs/step-progress/spec.md
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: jest.fn((path) => path) }))

const mockStore = { objects: {}, registerObjectType: () => {}, fetchObject: jest.fn() }
jest.mock('../../src/store/useObjectStore.js', () => ({ useObjectStore: () => mockStore }))

import axios from '@nextcloud/axios'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import CnCellRenderer from '../../src/components/CnCellRenderer/CnCellRenderer.vue'
import CnDetailHeaderChips from '../../src/components/CnDetailPage/CnDetailHeaderChips.vue'
import { invalidateEndpointSourceCache } from '../../src/composables/useEndpointSource.js'

async function flush() {
	for (let i = 0; i < 8; i++) {
		await new Promise((resolve) => setTimeout(resolve, 0))
		await nextTick()
	}
}

const BLUEPRINT = {
	statusTypes: [
		{ id: 'st-5', name: 'Afgesloten', order: 5, reachedAt: '' },
		{ id: 'st-1', name: 'Termijn bewaken', order: 1, reachedAt: '2026-01-01' },
		{ id: 'st-2', name: 'Deponering', order: 2, reachedAt: '' },
		{ id: 'st-3', name: 'Te laat gesignaleerd', order: 3, reachedAt: '2026-11-09' },
		{ id: 'st-4', name: 'Signaal aan het OM', order: 4, reachedAt: '2026-11-20' },
		{ id: 'st-x', name: 'Ingetrokken', order: 6, offPath: true },
	],
}

const SOURCE = {
	url: '/apps/dossiq/api/case-types/@object.caseType/blueprint?case=@objectId',
	path: 'statusTypes',
	labelField: 'name',
	orderField: 'order',
	dateField: 'reachedAt',
	offPathField: 'offPath',
}

const ROW = { id: 'case-1', caseType: 'ct-1', status: 'st-4' }

function cell(widgetProps, row = ROW) {
	return mount(CnCellRenderer, { props: { widget: 'steps', value: row.status, row, widgetProps } })
}

beforeEach(() => {
	invalidateEndpointSourceCache()
	axios.get.mockReset()
	axios.get.mockImplementation((url) => (url.includes('blueprint') ? Promise.resolve({ data: BLUEPRINT }) : Promise.reject(new Error('unexpected ' + url))))
})

describe('steps cell', () => {
	it('reads the steps for the row and shows its position with a dot per main-path step', async () => {
		const w = cell({ stepsSource: SOURCE })
		await flush()
		expect(axios.get).toHaveBeenCalledWith('/apps/dossiq/api/case-types/ct-1/blueprint?case=case-1', expect.anything())
		expect(w.find('.cn-step-progress__label').text()).toBe('Step 4 of 5')
		expect(w.findAll('.cn-step-progress__dot').map((d) => d.classes()[1])).toEqual([
			'cn-step-progress__dot--done',
			'cn-step-progress__dot--done',
			'cn-step-progress__dot--done',
			'cn-step-progress__dot--current',
			'cn-step-progress__dot--todo',
		])
	})

	it('names the current step for a screen reader, the dots hidden from it', async () => {
		const w = cell({ stepsSource: SOURCE })
		await flush()
		expect(w.find('.cn-step-progress__dots').attributes('aria-hidden')).toBe('true')
		expect(w.find('.cn-step-progress__sr-only').text()).toBe('Step 4 of 5, current step: Signaal aan het OM')
		expect(w.find('[data-testid="cn-step-progress"]').attributes('title')).toBe('Step 4 of 5, current step: Signaal aan het OM')
	})

	it('shows a skipped step as missed, in the dots and in words', async () => {
		const w = cell({ stepsSource: SOURCE, missedWhenSkipped: true })
		await flush()
		expect(w.findAll('[data-testid="cn-step-progress-dot-missed"]')).toHaveLength(1)
		expect(w.find('.cn-step-progress__label').text()).toBe('Step 4 of 5 · 1 missed')
		expect(w.find('.cn-step-progress__sr-only').text()).toBe('Step 4 of 5, current step: Signaal aan het OM, missed: Deponering')
	})

	it('can show the step name instead, or no dots', async () => {
		const w = cell({ stepsSource: SOURCE, label: 'name', dots: false })
		await flush()
		expect(w.find('.cn-step-progress__label').text()).toBe('Signaal aan het OM')
		expect(w.find('.cn-step-progress__dots').exists()).toBe(false)
	})

	it('asks once for rows that share a url', async () => {
		const source = { ...SOURCE, url: '/apps/dossiq/api/case-types/@object.caseType/blueprint' }
		cell({ stepsSource: source })
		cell({ stepsSource: source }, { id: 'case-2', caseType: 'ct-1', status: 'st-1' })
		await flush()
		expect(axios.get).toHaveBeenCalledTimes(1)
	})

	it('reads the steps from a list on the row', async () => {
		const row = { id: 'r', step: 'b', steps: [{ id: 'a', title: 'One' }, { id: 'b', title: 'Two' }, { id: 'c', title: 'Three', skipped: true }] }
		const w = cell({ stepsSource: { field: 'steps', labelField: 'title', missedField: 'skipped' }, currentField: 'step' }, row)
		await flush()
		expect(axios.get).not.toHaveBeenCalled()
		expect(w.find('.cn-step-progress__sr-only').text()).toBe('Step 2 of 3, current step: Two, missed: Three')
	})

	it('shows a dash when the row is on none of the steps', async () => {
		const w = cell({ stepsSource: SOURCE }, { ...ROW, status: 'elsewhere' })
		await flush()
		expect(w.find('[data-testid="cn-step-progress-empty"]').text()).toBe('—')
	})
})

describe('steps header chip', () => {
	it('draws the step progress inline in the header, whatever the key', async () => {
		const w = mount(CnDetailHeaderChips, {
			props: { fields: [{ key: 'step', format: 'steps', widgetProps: { stepsSource: SOURCE, dots: false } }], object: ROW, schema: { properties: {} }, register: 'dossiq' },
		})
		await flush()
		const chip = w.find('[data-testid="cn-detail-header-chip-step"]')
		expect(chip.find('.cn-step-progress--inline').exists()).toBe(true)
		expect(chip.find('.cn-step-progress__label').text()).toBe('Step 4 of 5')
		expect(chip.find('.hidden-visually').exists()).toBe(false)
	})
})

describe('header fields as one plain line (KVK case boards)', () => {
	const KVK_FIELDS = [
		'identifier',
		{ key: 'step', format: 'steps', widgetProps: { stepsSource: SOURCE, missedWhenSkipped: true, dots: false, text: 'stap {current} van {total}' } },
		{ key: 'assignee', text: 'behandelaar {assignee}' },
	]

	it('reads "HR-2026-0349 · stap 4 van 5 · behandelaar ..." as kvk/DqCaseAnnualAccounts draws it', async () => {
		const w = mount(CnDetailHeaderChips, {
			props: { fields: KVK_FIELDS, object: { ...ROW, identifier: 'HR-2026-0349', assignee: 'Lotte de Graaf' }, schema: { properties: {} }, register: 'dossiq', plain: true },
		})
		await flush()
		expect(w.find('[data-testid="cn-detail-header-chips"]').classes()).toContain('cn-detail-header-chips--plain')
		// The step text replaces the label, the missed count included: the board reads "stap 4 van 5".
		expect(w.find('[data-testid="cn-detail-header-chip-step"] .cn-step-progress__label').text()).toBe('stap 4 van 5')
		expect(w.find('[data-testid="cn-detail-header-chip-step"] .cn-step-progress__sr-only').text()).toBe('Step 4 of 5, current step: Signaal aan het OM, missed: Deponering')
		expect(w.find('[data-testid="cn-detail-header-chip-assignee"]').text()).toBe('behandelaar Lotte de Graaf')
		expect(w.find('[data-testid="cn-detail-header-chip-assignee"] .hidden-visually').exists()).toBe(false)
		const css = require('fs').readFileSync(require('path').join(__dirname, '../../src/components/CnDetailPage/CnDetailHeaderChips.vue'), 'utf8')
		expect(css).toMatch(/\.cn-detail-header-chips--plain \.cn-detail-header-chips__chip:not\(:last-child\)::after \{\s*content: '·';/)
	})

	it('translates the templates with the page translate function and drops an empty one', async () => {
		const translate = jest.fn((text) => text.replace('behandelaar', 'handler'))
		const w = mount(CnDetailHeaderChips, {
			props: { fields: KVK_FIELDS, object: { ...ROW, identifier: 'HR-1', assignee: 'sanne' }, schema: { properties: {} }, register: 'dossiq', translate },
		})
		await flush()
		expect(translate).toHaveBeenCalledWith('stap {current} van {total}')
		expect(w.find('[data-testid="cn-detail-header-chip-assignee"]').text()).toBe('handler sanne')
		expect(w.find('[data-testid="cn-detail-header-chips"]').classes()).not.toContain('cn-detail-header-chips--plain')
		const empty = mount(CnDetailHeaderChips, {
			props: { fields: [{ key: 'assignee', text: 'behandelaar {assignee}' }], object: { ...ROW }, schema: { properties: {} }, register: 'dossiq' },
		})
		expect(empty.find('[data-testid="cn-detail-header-chip-assignee"]').exists()).toBe(false)
	})

	it('accepts headerFieldsPlain and a text field in a v2 manifest', () => {
		const { validateManifestV2 } = require('../../src/utils/validateManifest.js')
		const page = { id: 'CaseDetail', route: '/cases/:id', type: 'detail', title: 'Case', config: { register: 'dossiq', schema: 'case', headerFieldsPlain: true, headerFields: KVK_FIELDS } }
		expect(validateManifestV2({ $schema: 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json', version: '2.0.0', menu: [], pages: [page] }).valid).toBe(true)
	})
})
