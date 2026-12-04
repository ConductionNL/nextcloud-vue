/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The detail header under the board look is two rows on the ground: the title
 * as an h1 with the buttons on row 1; the pills, the breadcrumb, a middle dot
 * and the meta line on row 2. Without the look nothing changes.
 *
 * @spec openspec/changes/screens-detail-page-parity/specs/detail-page-board-look/spec.md#requirement-the-detail-header-is-two-rows-on-the-ground
 */
import { mount } from '@vue/test-utils'
import CnDetailPage from '../../src/components/CnDetailPage/CnDetailPage.vue'
import { resolveHeaderMeta } from '../../src/utils/headerMeta.js'
import { validateManifestV2 } from '../../src/utils/validateManifest.js'

const CASE = {
	name: 'Verlichting fietspad Lindelaan',
	identifier: '2026-0082',
	channel: 'Mijn Zuiddrecht',
	kind: 'Woo request',
	status: 'In progress',
}

function makeStore(object) {
	return {
		objects: { 'reg-case': { 'id-1': object } },
		schemas: {},
		objectTypeRegistry: {},
		registerObjectType: jest.fn(),
		fetchObject: jest.fn(async () => null),
		fetchSchema: jest.fn(async () => null),
	}
}

const stubs = {
	NcBreadcrumbs: { name: 'NcBreadcrumbs', template: '<nav class="nc-breadcrumbs-stub"><slot /></nav>' },
	NcBreadcrumb: { name: 'NcBreadcrumb', props: ['name', 'to', 'href'], template: '<span class="crumb">{{ name }}</span>' },
	CnDashboardGrid: { template: '<div class="grid" />' },
	CnDetailWidgetHost: { template: '<div class="host" />' },
}

function mountPage(props = {}, look = 'board', object = CASE) {
	return mount(CnDetailPage, {
		props: {
			title: 'Case',
			register: 'reg',
			schema: 'case',
			objectId: 'id-1',
			objectStore: makeStore(object),
			typePill: { field: 'kind' },
			statusPill: { field: 'status' },
			breadcrumb: { label: 'All cases', route: 'cases', currentField: 'identifier' },
			headerMeta: 'via {channel}',
			...props,
		},
		global: { stubs, provide: look ? { cnLook: look } : {} },
	})
}

const row2 = (w) => w.find('[data-testid="cn-detail-page-header-row2"]')

describe('CnDetailPage: the board header', () => {
	it('draws the title as an h1 on row 1', () => {
		const w = mountPage()
		const h1 = w.find('[data-testid="cn-detail-page-header"] h1.cn-detail-page__title')
		expect(h1.exists()).toBe(true)
		expect(h1.text()).toBe('Verlichting fietspad Lindelaan')
		expect(w.find('h2.cn-detail-page__title').exists()).toBe(false)
		expect(w.find('[data-testid="cn-detail-page-header"]').classes()).toContain('cn-detail-page__header--board')
		expect(w.classes()).toContain('cn-look-board')
	})

	it('puts the pills, the breadcrumb, a middle dot and the meta line on row 2', () => {
		const row = row2(mountPage())
		expect(row.exists()).toBe(true)
		expect(row.find('[data-testid="cn-detail-page-pill-type"]').text()).toBe('Woo request')
		expect(row.find('[data-testid="cn-detail-page-pill-status"]').text()).toBe('In progress')
		expect(row.find('[data-testid="cn-detail-page-breadcrumbs"]').text()).toContain('All cases')
		expect(row.find('[data-testid="cn-detail-page-header-dot"]').exists()).toBe(true)
		expect(row.find('[data-testid="cn-detail-page-header-meta"]').text()).toBe('via Mijn Zuiddrecht')
	})

	it('draws no breadcrumb above the header, no icon, no eyebrow and no pills in the title block', () => {
		const w = mountPage({ icon: 'Folder' })
		const header = w.find('[data-testid="cn-detail-page-header"]')
		// The only breadcrumb is the one on row 2.
		expect(w.findAll('[data-testid="cn-detail-page-breadcrumbs"]')).toHaveLength(1)
		expect(row2(w).find('[data-testid="cn-detail-page-breadcrumbs"]').exists()).toBe(true)
		expect(header.find('.cn-detail-page__icon').exists()).toBe(false)
		expect(header.find('[data-testid="cn-detail-page-type-eyebrow"]').exists()).toBe(false)
		expect(header.find('.cn-detail-page__header-text [data-testid="cn-detail-page-pills"]').exists()).toBe(false)
	})

	it('draws the breadcrumb above the header, and not on row 2, with breadcrumbPlacement above', () => {
		const w = mountPage({ breadcrumbPlacement: 'above' })
		const crumbs = w.findAll('[data-testid="cn-detail-page-breadcrumbs"]')
		expect(crumbs).toHaveLength(1)
		expect(crumbs[0].classes()).toContain('cn-detail-page__breadcrumbs--above')
		expect(crumbs[0].text()).toContain('All cases')
		// It comes before the header, and row 2 keeps the pills and the meta line.
		const header = w.find('[data-testid="cn-detail-page-header"]')
		expect(crumbs[0].element.compareDocumentPosition(header.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
		expect(row2(w).find('[data-testid="cn-detail-page-breadcrumbs"]').exists()).toBe(false)
		expect(row2(w).find('[data-testid="cn-detail-page-pills"]').exists()).toBe(true)
		expect(row2(w).find('[data-testid="cn-detail-page-header-meta"]').exists()).toBe(true)
		expect(row2(w).find('[data-testid="cn-detail-page-header-dot"]').exists()).toBe(false)
	})

	it('draws a line under the name filled from the record, and the first entry whose condition holds', () => {
		const w = mountPage({ headerLine: 'Ingediend via {channel} · {missing}' })
		const line = w.find('[data-testid="cn-detail-page-header-line"]')
		expect(line.text()).toBe('Ingediend via Mijn Zuiddrecht')
		// It reads under the title, inside the title block.
		const title = w.find('.cn-detail-page__header-text h1.cn-detail-page__title')
		expect(title.element.compareDocumentPosition(line.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

		const picked = mountPage({ headerLine: [
			{ when: { field: 'kind', value: 'Complaint' }, text: 'Klacht {identifier}' },
			{ when: { field: 'kind', value: 'Woo request' }, text: 'Woo {identifier}' },
			{ text: 'Anders' },
		] })
		expect(picked.find('[data-testid="cn-detail-page-header-line"]').text()).toBe('Woo 2026-0082')
		const fallback = mountPage({ headerLine: [{ when: { field: 'kind', value: 'Complaint' }, text: 'Klacht' }, { text: 'Anders' }] })
		expect(fallback.find('[data-testid="cn-detail-page-header-line"]').text()).toBe('Anders')
	})

	it('draws no line when none is declared, no entry holds or no token has a value', () => {
		expect(mountPage().find('[data-testid="cn-detail-page-header-line"]').exists()).toBe(false)
		expect(mountPage({ headerLine: [{ when: { field: 'kind', value: 'Complaint' }, text: 'Klacht' }] }).find('[data-testid="cn-detail-page-header-line"]').exists()).toBe(false)
		expect(mountPage({ headerLine: 'via {missing}' }).find('[data-testid="cn-detail-page-header-line"]').exists()).toBe(false)
	})

	it('draws a tile beside the name when headerTile names an icon and its condition holds', () => {
		const w = mountPage({ headerTile: { icon: 'OfficeBuildingOutline' } })
		const header = w.find('[data-testid="cn-detail-page-header"]')
		const tile = header.find('.cn-detail-page__header-left > [data-testid="cn-detail-page-header-tile"]')
		expect(tile.exists()).toBe(true)
		expect(tile.attributes('aria-hidden')).toBe('true')
		expect(header.classes()).toContain('cn-detail-page__header--with-tile')
		// The tile comes before the name block.
		const text = header.find('.cn-detail-page__header-text')
		expect(tile.element.compareDocumentPosition(text.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

		const off = mountPage({ headerTile: { icon: 'OfficeBuildingOutline', when: { field: 'kind', value: 'Company' } } })
		expect(off.find('[data-testid="cn-detail-page-header-tile"]').exists()).toBe(false)
		expect(off.find('[data-testid="cn-detail-page-header"]').classes()).not.toContain('cn-detail-page__header--with-tile')
		expect(mountPage().find('[data-testid="cn-detail-page-header-tile"]').exists()).toBe(false)
	})

	it('carries the states whose condition holds on the header, as a class and data-header-state', () => {
		const w = mountPage({ headerStateWhen: [
			{ when: { field: 'status', value: 'In progress' }, state: 'late' },
			{ when: { field: 'status', value: 'Closed' }, state: 'closed' },
			{ when: { field: 'kind', value: 'Woo request' }, state: 'public' },
			{ when: { field: 'kind', value: 'Woo request' }, state: 'Not A State' },
		] })
		const header = w.find('[data-testid="cn-detail-page-header"]')
		expect(header.classes()).toContain('cn-detail-page__header--state-late')
		expect(header.classes()).toContain('cn-detail-page__header--state-public')
		expect(header.classes()).not.toContain('cn-detail-page__header--state-closed')
		expect(header.attributes('data-header-state')).toBe('late public')

		const none = mountPage().find('[data-testid="cn-detail-page-header"]')
		expect(none.attributes('data-header-state')).toBeUndefined()
		expect(none.classes().some((name) => name.startsWith('cn-detail-page__header--state-'))).toBe(false)
	})

	it('puts the actions below the title only for the records headerActionsBelowWhen holds for', () => {
		const below = 'cn-detail-page__header--actions-below'
		const when = { field: 'kind', value: 'Woo request' }
		expect(mountPage({ headerActionsBelowWhen: when }).find('[data-testid="cn-detail-page-header"]').classes()).toContain(below)
		expect(mountPage({ headerActionsBelowWhen: { field: 'kind', value: 'Company' } }).find('[data-testid="cn-detail-page-header"]').classes()).not.toContain(below)
		// headerActionsBelow stays the switch for every record.
		expect(mountPage({ headerActionsBelow: true, headerActionsBelowWhen: { field: 'kind', value: 'Company' } }).find('[data-testid="cn-detail-page-header"]').classes()).toContain(below)
		expect(mountPage().find('[data-testid="cn-detail-page-header"]').classes()).not.toContain(below)
	})

	it('ends the breadcrumb on the kenmerk, and on the title when the record has none', () => {
		const withKenmerk = mountPage()
		expect(row2(withKenmerk).find('[data-testid="cn-detail-page-breadcrumbs"]').text()).toContain('2026-0082')
		const without = mountPage({}, 'board', { name: 'Budget 2027', kind: 'Decision', status: 'Open' })
		const text = row2(without).find('[data-testid="cn-detail-page-breadcrumbs"]').text()
		expect(text).toContain('Budget 2027')
		expect(without.find('h1.cn-detail-page__title').text()).toBe('Budget 2027')
	})

	it('draws no dot and no meta line when there is no meta', () => {
		const w = mountPage({ headerMeta: '' })
		expect(row2(w).find('[data-testid="cn-detail-page-header-dot"]').exists()).toBe(false)
		expect(row2(w).find('[data-testid="cn-detail-page-header-meta"]').exists()).toBe(false)
	})

	it('drops the meta line when a token has no value', () => {
		const w = mountPage({}, 'board', { ...CASE, channel: '' })
		expect(row2(w).find('[data-testid="cn-detail-page-header-meta"]').exists()).toBe(false)
		expect(row2(w).find('[data-testid="cn-detail-page-header-dot"]').exists()).toBe(false)
	})

	it('renders the header chips on row 2 after the breadcrumb, before the dot and the meta line', () => {
		const w = mountPage({ headerFields: ['identifier'] })
		expect(row2(w).find('[data-testid="cn-detail-header-chips"]').exists()).toBe(true)
		expect(w.findAll('[data-testid="cn-detail-header-chips"]')).toHaveLength(1)
		const order = row2(w).element.children
		const testIds = Array.from(order).map((el) => el.getAttribute('data-testid') || el.className)
		const at = (id) => testIds.findIndex((t) => String(t).includes(id))
		expect(at('cn-detail-page-breadcrumbs')).toBeLessThan(at('cn-detail-header-chips'))
		expect(at('cn-detail-header-chips')).toBeLessThan(at('cn-detail-page-header-dot'))
		expect(at('cn-detail-page-header-dot')).toBeLessThan(at('cn-detail-page-header-meta'))
	})

	it('draws no dot after the chips when there is no meta line', () => {
		const w = mountPage({ headerFields: ['identifier'], headerMeta: '' })
		expect(row2(w).find('[data-testid="cn-detail-header-chips"]').exists()).toBe(true)
		expect(row2(w).find('[data-testid="cn-detail-page-header-dot"]').exists()).toBe(false)
	})

	it('does not draw the header as a card in the board look', () => {
		const w = mountPage({ headerCard: true })
		expect(w.find('[data-testid="cn-detail-page-header"]').classes()).not.toContain('cn-detail-page__header--card')
	})

	it('takes the look from its own look prop without an app look', () => {
		const w = mountPage({ look: 'board' }, null)
		expect(w.find('h1.cn-detail-page__title').exists()).toBe(true)
		expect(row2(w).exists()).toBe(true)
	})

	it('renders exactly as before without the look', () => {
		const w = mountPage({}, null)
		expect(row2(w).exists()).toBe(false)
		expect(w.find('h2.cn-detail-page__title').exists()).toBe(true)
		expect(w.find('h1.cn-detail-page__title').exists()).toBe(false)
		// The breadcrumb stays above the header, the pills in the title block.
		expect(w.findAll('[data-testid="cn-detail-page-breadcrumbs"]')).toHaveLength(1)
		expect(w.find('.cn-detail-page__header-text [data-testid="cn-detail-page-pills"]').exists()).toBe(true)
		expect(w.classes()).not.toContain('cn-look-board')
		expect(w.find('[data-testid="cn-detail-page-header"]').classes()).toEqual(['cn-detail-page__header'])
	})
})

describe('resolveHeaderMeta', () => {
	it('fills tokens from the record, including dotted paths', () => {
		expect(resolveHeaderMeta('via {channel}', { channel: 'Web' })).toBe('via Web')
		expect(resolveHeaderMeta('{a.b} / {c}', { a: { b: 'x' }, c: 'y' })).toBe('x / y')
	})

	it('returns an empty line when any token is empty, and a plain template as written', () => {
		expect(resolveHeaderMeta('via {channel}', { channel: '' })).toBe('')
		expect(resolveHeaderMeta('via {channel}', null)).toBe('')
		expect(resolveHeaderMeta('Mijn Zuiddrecht', null)).toBe('Mijn Zuiddrecht')
		expect(resolveHeaderMeta('', {})).toBe('')
	})
})

describe('resolveHeaderMeta formats', () => {
	const now = new Date('2026-10-12T12:00:00')

	it('writes a date token as the row templates do', () => {
		expect(resolveHeaderMeta('{createdAt|days} days open', { createdAt: '2026-10-06T09:00:00' }, now)).toBe('6 days open')
		expect(resolveHeaderMeta('via {channel} · {createdAt|relative}', { channel: 'Web', createdAt: '2026-10-12T09:42:00' }, now)).toMatch(/^via Web · \S+/)
		expect(resolveHeaderMeta('via {channel} · {createdAt|relative}', { channel: 'Web', createdAt: '2026-10-12T09:42:00' }, now)).not.toContain('2026-10-12T')
	})

	it('drops a formatted token without a value with its separator, and the line when nothing is left', () => {
		expect(resolveHeaderMeta('via {channel} · {createdAt|relative}', { channel: 'Web' }, now)).toBe('via Web')
		expect(resolveHeaderMeta('via {channel} · {createdAt|relative}', {}, now)).toBe('')
	})
})

describe('manifest: the board header keys on a detail page', () => {
	const manifest = (config) => ({
		$schema: 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json',
		version: '2.0.0',
		menu: [],
		pages: [{ id: 'CaseDetail', route: '/cases/:id', type: 'detail', title: 'Case', config: { register: 'r', schema: 'case', ...config } }],
	})

	it('accepts headerMeta, tabsLabel and identifierField', () => {
		const result = validateManifestV2(manifest({ look: 'board', headerMeta: 'via {channel}', tabsLabel: 'Case parts', identifierField: 'identifier' }))
		expect(result.errors).toEqual([])
	})

	it('accepts breadcrumbPlacement in the manifest and refuses an unknown place', () => {
		expect(validateManifestV2(manifest({ breadcrumbPlacement: 'above' })).errors).toEqual([])
		expect(validateManifestV2(manifest({ breadcrumbPlacement: 'left' })).valid).toBe(false)
	})

	it('accepts headerLine, headerTile and headerStateWhen and refuses a malformed one', () => {
		expect(validateManifestV2(manifest({
			headerLine: [{ when: { field: 'kind', value: 'x' }, text: 'Line {a}' }, { text: 'Other' }],
			headerTile: { icon: 'OfficeBuildingOutline' },
			headerStateWhen: [{ when: { field: 'deadline', op: 'lt', value: '@today' }, state: 'late' }],
		})).errors).toEqual([])
		expect(validateManifestV2(manifest({ headerLine: 'Line {a}' })).errors).toEqual([])
		expect(validateManifestV2(manifest({ headerTile: {} })).valid).toBe(false)
		expect(validateManifestV2(manifest({ headerStateWhen: [{ when: { field: 'a' }, state: 'Late!' }] })).valid).toBe(false)
		expect(validateManifestV2(manifest({ headerLine: [{ when: { field: 'a' } }] })).valid).toBe(false)
	})

	it('accepts headerFacts and refuses a fact without a label', () => {
		expect(validateManifestV2(manifest({ headerFacts: [{ key: 'kvk', label: 'KVK-nummer', text: '{kvkNumber}' }, { label: 'Bezoekadres', text: '{address.postcode|postcode}', when: { field: 'address', op: 'exists' } }] })).errors).toEqual([])
		expect(validateManifestV2(manifest({ headerFacts: [{ text: '{kvkNumber}' }] })).valid).toBe(false)
	})

	it('accepts headerActionsBelowWhen as a condition object and refuses another shape', () => {
		expect(validateManifestV2(manifest({ headerActionsBelowWhen: { field: 'caseType.identifier', value: 'deponering' } })).errors).toEqual([])
		expect(validateManifestV2(manifest({ headerActionsBelowWhen: true })).valid).toBe(false)
	})

	it('refuses an empty or non-text value', () => {
		expect(validateManifestV2(manifest({ headerMeta: '' })).valid).toBe(false)
		expect(validateManifestV2(manifest({ tabsLabel: 3 })).valid).toBe(false)
		expect(validateManifestV2(manifest({ identifierField: '' })).valid).toBe(false)
	})
})

describe('CnDetailPage headerFacts (kvk/DqCompany)', () => {
	const COMPANY = {
		name: 'Groenwerk Van Dijk B.V.',
		kvkNumber: '90733105',
		establishments: [{ main: true, identifier: '990000733101' }],
		address: { streetName: 'Veenbloemweg', houseNumber: 5, postcode: '3812ZX', place: 'Amersfoort' },
	}
	const FACTS = [
		{ key: 'kvk', label: 'KVK-nummer', text: '{kvkNumber}' },
		{ key: 'main', label: 'Hoofdvestiging', text: '{establishments.0.identifier}' },
		{ key: 'address', label: 'Bezoekadres', text: '{address.streetName} {address.houseNumber}, {address.postcode|postcode} {address.place}' },
		{ key: 'seat', label: 'Statutaire zetel', text: '{statutorySeat}' },
		{ key: 'gone', label: 'Opgeheven', text: '{name}', when: { field: 'legalStatus', value: 'Opgeheven' } },
	]

	it('draws each fact as a muted label and a bold value, in the declared order', async () => {
		const w = mountPage({ headerFacts: FACTS }, 'board', COMPANY)
		await w.vm.$nextTick()
		const facts = w.findAll('[data-testid^="cn-detail-page-header-fact-"]')
		expect(facts.map((f) => [f.find('dt').text(), f.find('dd').text()])).toEqual([
			['KVK-nummer', '90733105'],
			['Hoofdvestiging', '990000733101'],
			['Bezoekadres', 'Veenbloemweg 5, 3812 ZX Amersfoort'],
		])
	})

	it('leaves out a fact whose condition fails or whose template fills nothing, and draws no list without facts', async () => {
		const w = mountPage({ headerFacts: FACTS }, 'board', COMPANY)
		await w.vm.$nextTick()
		expect(w.find('[data-testid="cn-detail-page-header-fact-seat"]').exists()).toBe(false)
		expect(w.find('[data-testid="cn-detail-page-header-fact-gone"]').exists()).toBe(false)
		const none = mountPage({}, 'board', COMPANY)
		await none.vm.$nextTick()
		expect(none.find('[data-testid="cn-detail-page-header-facts"]').exists()).toBe(false)
	})

	it('undoes core\'s dl/dt column so a fact reads label then value', () => {
		const css = require('fs').readFileSync(require('path').join(__dirname, '../../src/css/detail-page.css'), 'utf8')
		const rule = css.match(/\.cn-detail-page__header-fact dt,\s*\.cn-detail-page__header-fact dd \{([^}]*)\}/)
		expect(rule).not.toBeNull()
		expect(rule[1]).toMatch(/width: auto/)
		expect(rule[1]).toMatch(/padding: 0/)
		expect(rule[1]).toMatch(/text-align: start/)
	})

	it('writes a Dutch postcode with its space through {path|postcode}', () => {
		expect(resolveHeaderMeta('{p|postcode}', { p: '3812zx' })).toBe('3812 ZX')
		expect(resolveHeaderMeta('{p|postcode}', { p: 'SW1A 1AA' })).toBe('SW1A 1AA')
	})
})
