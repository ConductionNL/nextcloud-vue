/**
 * Tests for CnCellRenderer's column-formatter and column-widget resolution.
 *
 * - `formatter`: id resolves against the injected `cnFormatters` registry;
 *   when resolvable the cell renders `cnFormatters[formatter](value, row, property)`
 *   as text. Unknown ids / missing registry / throwing formatters fall back.
 * - `widget`: id resolves against `cnCellWidgets` (consumer registry); the
 *   built-in `"badge"` renders `CnStatusBadge`; unknown widget ids fall back.
 */

import { mount } from '@vue/test-utils'
import { h } from 'vue'

const CnCellRenderer = require('../../src/components/CnCellRenderer/CnCellRenderer.vue').default
const { CnStatusBadge } = require('../../src/components/CnStatusBadge/index.js')

/**
 * Mount helper.
 *
 * @param {object} propsData Component props.
 * @param {object} [provide] Provide map (e.g. `{ cnFormatters, cnCellWidgets }`); omit for none.
 * @return {object} The Vue Test Utils wrapper.
 */
function mountRenderer(propsData, provide) {
	return mount(CnCellRenderer, {
		propsData,
		...(provide !== undefined ? { provide } : {}),
	})
}

describe('CnCellRenderer — column formatters', () => {
	it('renders a registered formatter with (value, row, property)', () => {
		const seen = []
		const wrapper = mountRenderer(
			{
				value: 'lead.created',
				property: { type: 'string' },
				formatter: 'humanTrigger',
				row: { trigger: 'lead.created', name: 'Welcome flow' },
			},
			{
				cnFormatters: {
					humanTrigger: (value, row, property) => {
						seen.push({ value, row, property })
						return 'Lead created'
					},
				},
			},
		)
		expect(wrapper.text()).toBe('Lead created')
		expect(seen).toHaveLength(1)
		expect(seen[0].value).toBe('lead.created')
		expect(seen[0].row).toEqual({ trigger: 'lead.created', name: 'Welcome flow' })
		expect(seen[0].property).toEqual({ type: 'string' })
	})

	it('falls back to type-aware rendering when the formatter id is unknown', () => {
		const wrapper = mountRenderer(
			{ value: 'plain text', property: { type: 'string' }, formatter: 'nope' },
			{ cnFormatters: { humanTrigger: () => 'unreachable' } },
		)
		expect(wrapper.text()).toBe('plain text')
	})

	it('falls back when no cnFormatters registry is provided', () => {
		const wrapper = mountRenderer({ value: 'plain text', property: { type: 'string' }, formatter: 'humanTrigger' })
		expect(wrapper.text()).toBe('plain text')
	})

	it('renders unchanged when no formatter is set (regression)', () => {
		const wrapper = mountRenderer({ value: 42, property: { type: 'integer' } }, { cnFormatters: { humanTrigger: () => 'x' } })
		expect(wrapper.text()).toBe('42')
	})

	it('falls back and warns when the formatter throws', () => {
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		const wrapper = mountRenderer(
			{ value: 'plain text', property: { type: 'string' }, formatter: 'boom' },
			{ cnFormatters: { boom: () => {
				throw new Error('kaboom')
			} } },
		)
		expect(wrapper.text()).toBe('plain text')
		expect(warn).toHaveBeenCalled()
		warn.mockRestore()
	})

	it('passes the column formatterOptions as the formatter\'s fourth argument', () => {
		const seen = []
		const wrapper = mountRenderer(
			{
				value: 1000,
				property: { type: 'number' },
				formatter: 'currency',
				formatterOptions: { currency: 'USD', decimals: 0 },
			},
			{
				cnFormatters: {
					currency: (value, row, property, options) => {
						seen.push(options)
						return `${options.currency} ${value}`
					},
				},
			},
		)
		expect(wrapper.text()).toBe('USD 1000')
		expect(seen).toEqual([{ currency: 'USD', decimals: 0 }])
	})

	it('hands undefined options to a three-argument formatter (back-compat)', () => {
		const seen = []
		mountRenderer(
			{ value: 'x', property: { type: 'string' }, formatter: 'plain' },
			{ cnFormatters: { plain: (...args) => {
				seen.push(args)
				return 'ok'
			} } },
		)
		expect(seen[0][3]).toBeUndefined()
	})
})

describe('CnCellRenderer — column widgets', () => {
	it('renders the built-in "badge" widget as a CnStatusBadge', () => {
		const wrapper = mountRenderer({ value: 'open', property: { type: 'string' }, widget: 'badge' })
		const badge = wrapper.findComponent(CnStatusBadge)
		expect(badge.exists()).toBe(true)
		expect(badge.props('label')).toBe('open')
		expect(badge.props('variant')).toBe('default')
	})

	it('passes widgetProps.variant through to the built-in badge', () => {
		const wrapper = mountRenderer({ value: 'failed', property: { type: 'string' }, widget: 'badge', widgetProps: { variant: 'error' } })
		expect(wrapper.findComponent(CnStatusBadge).props('variant')).toBe('error')
	})

	it('renders a dash for the built-in badge when the value is empty', () => {
		const wrapper = mountRenderer({ value: null, property: { type: 'string' }, widget: 'badge' })
		expect(wrapper.findComponent(CnStatusBadge).exists()).toBe(false)
		expect(wrapper.text()).toBe('—')
	})

	it('renders a consumer-registered widget with { value, row, property, formatted, ...widgetProps }', () => {
		const Pill = {
			name: 'TestPill',
			props: ['value', 'row', 'property', 'formatted', 'tone'],
			render() {
				return h('span', { 'data-test': 'pill', 'data-tone': this.tone }, `${this.formatted}|${this.row.id}`)
			},
		}
		const wrapper = mountRenderer(
			{ value: 'x', property: { type: 'string' }, widget: 'pill', widgetProps: { tone: 'cool' }, row: { id: 7 } },
			{ cnCellWidgets: { pill: Pill } },
		)
		const el = wrapper.find('[data-test="pill"]')
		expect(el.exists()).toBe(true)
		expect(el.text()).toBe('x|7')
		expect(el.attributes('data-tone')).toBe('cool')
	})

	it('a consumer widget receives the formatter-shaped value as `formatted` when formatter is also set', () => {
		const Plain = { name: 'Plain', props: ['formatted'], render() {
			return h('span', { 'data-test': 'p' }, this.formatted)
		} }
		const wrapper = mountRenderer(
			{ value: 'lead.created', property: { type: 'string' }, formatter: 'human', widget: 'plain' },
			{ cnFormatters: { human: () => 'Lead created' }, cnCellWidgets: { plain: Plain } },
		)
		expect(wrapper.find('[data-test="p"]').text()).toBe('Lead created')
	})

	it('falls back to type-aware rendering when the widget id is unknown', () => {
		const wrapper = mountRenderer({ value: 42, property: { type: 'integer' }, widget: 'nope' }, { cnCellWidgets: {} })
		expect(wrapper.text()).toBe('42')
	})

	it('badge stays on the WIDGET mechanism: a formatter-shaped value feeds the badge label', () => {
		// The pill needs a component (CnStatusBadge), which formatters (string
		// returners) cannot produce — so `badge` is a widget, optionally fed by
		// a formatter for its label.
		const wrapper = mountRenderer(
			{ value: -3, property: { type: 'integer' }, widget: 'badge', formatter: 'phrase', widgetProps: { variant: 'error' } },
			{ cnFormatters: { phrase: (v) => `${Math.abs(v)} days overdue` } },
		)
		const badge = wrapper.findComponent(CnStatusBadge)
		expect(badge.exists()).toBe(true)
		expect(badge.props('label')).toBe('3 days overdue')
		expect(badge.props('variant')).toBe('error')
	})

	it('renders the built-in "fkResolve" widget as a CnFkResolveCell with mapped config', () => {
		const wrapper = mountRenderer({
			value: 'uuid-1',
			property: { type: 'string' },
			widget: 'fkResolve',
			widgetProps: { register: 'crm', schema: 'client', labelField: 'companyName' },
		})
		const cell = wrapper.findComponent({ name: 'CnFkResolveCell' })
		expect(cell.exists()).toBe(true)
		expect(cell.props('value')).toBe('uuid-1')
		expect(cell.props('register')).toBe('crm')
		expect(cell.props('schema')).toBe('client')
		expect(cell.props('labelField')).toBe('companyName')
	})

	it('renders a dash for the built-in fkResolve when the value is empty', () => {
		const wrapper = mountRenderer({ value: null, property: { type: 'string' }, widget: 'fkResolve' })
		expect(wrapper.findComponent({ name: 'CnFkResolveCell' }).exists()).toBe(false)
		expect(wrapper.text()).toBe('—')
	})

	it('a consumer-registered fkResolve override wins over the built-in', () => {
		const Custom = { name: 'CustomFk', render() {
			return h('span', { 'data-test': 'custom-fk' }, 'custom')
		} }
		const wrapper = mountRenderer(
			{ value: 'uuid-1', property: { type: 'string' }, widget: 'fkResolve' },
			{ cnCellWidgets: { fkResolve: Custom } },
		)
		expect(wrapper.find('[data-test="custom-fk"]').exists()).toBe(true)
		expect(wrapper.findComponent({ name: 'CnFkResolveCell' }).exists()).toBe(false)
	})
})

describe('CnCellRenderer — built-in "link" widget (REQ-MIPFU-2)', () => {
	// Stub vue-router's RouterLink globally so `<router-link>` resolves
	// in the test environment (CnCellRenderer renders one for the
	// `widgetProps.route` case).
	const RouterLinkStub = {
		name: 'RouterLink',
		props: ['to'],
		render() {
			return h('a', { 'data-test': 'router-link', 'data-to': JSON.stringify(this.to) }, this.$slots.default)
		},
	}

	function mountLink(propsData) {
		return mount(CnCellRenderer, {
			propsData,
			stubs: { 'router-link': RouterLinkStub, RouterLink: RouterLinkStub },
		})
	}

	it('renders a router-link when widgetProps.route is set (default param id from rowKey)', () => {
		const wrapper = mountLink({
			value: 'Acme',
			property: { type: 'string' },
			widget: 'link',
			widgetProps: { route: 'ContactDetail' },
			row: { id: 'abc-123', title: 'Acme' },
		})
		const link = wrapper.find('[data-test="router-link"]')
		expect(link.exists()).toBe(true)
		expect(JSON.parse(link.attributes('data-to'))).toEqual({ name: 'ContactDetail', params: { id: 'abc-123' } })
		expect(link.text()).toBe('Acme')
	})

	it('renders plain text when the row has no value for a route param (no "Missing required param")', () => {
		const wrapper = mountLink({
			value: 'Notice 7',
			property: { type: 'string' },
			widget: 'link',
			widgetProps: { route: 'CaseDetail', params: { id: 'caseId' } },
			row: { id: 'notice-7', caseId: '' },
		})
		expect(wrapper.find('[data-test="router-link"]').exists()).toBe(false)
		expect(wrapper.text()).toBe('Notice 7')
	})

	it('honours an explicit widgetProps.params map', () => {
		const wrapper = mountLink({
			value: 'C1',
			property: { type: 'string' },
			widget: 'link',
			widgetProps: { route: 'CohortTimetable', params: { cohortId: 'id' } },
			row: { id: 'cohort-7', title: 'C1' },
		})
		const link = wrapper.find('[data-test="router-link"]')
		expect(JSON.parse(link.attributes('data-to'))).toEqual({ name: 'CohortTimetable', params: { cohortId: 'cohort-7' } })
	})

	it('renders an external anchor when widgetProps.href is set (with {key} substitution)', () => {
		const wrapper = mountLink({
			value: 'X',
			property: { type: 'string' },
			widget: 'link',
			widgetProps: { href: 'https://x.example/{id}' },
			row: { id: '42', title: 'X' },
		})
		const a = wrapper.find('a[target="_blank"]')
		expect(a.exists()).toBe(true)
		expect(a.attributes('href')).toBe('https://x.example/42')
		expect(a.attributes('rel')).toContain('noopener')
		expect(a.text()).toBe('X')
	})

	it('opens in the same tab with widgetProps.target "_self", for a row that opens a card on the same page (DqInstellingen)', () => {
		const wrapper = mountLink({
			value: 'Kadaster (BRK) and WOZ',
			property: { type: 'string' },
			widget: 'link',
			widgetProps: { href: '{settingsUrl}', target: '_self' },
			row: { id: 'kadaster', settingsUrl: '/settings/admin/dossiq?tab=integrations#section-kadaster' },
		})
		const a = wrapper.find('a.cn-cell-renderer__link')
		expect(a.attributes('href')).toBe('/settings/admin/dossiq?tab=integrations#section-kadaster')
		expect(a.attributes('target')).toBeUndefined()
		expect(a.attributes('rel')).toBeUndefined()
	})

	it('opens an in-page anchor in the same tab', () => {
		const wrapper = mountLink({
			value: 'Kadaster',
			property: { type: 'string' },
			widget: 'link',
			widgetProps: { href: '#section-{id}' },
			row: { id: 'kadaster' },
		})
		const a = wrapper.find('a.cn-cell-renderer__link')
		expect(a.attributes('href')).toBe('#section-kadaster')
		expect(a.attributes('target')).toBeUndefined()
	})

	it('falls back to plain text + warns once when no target resolves', () => {
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		try {
			const wrapper = mountLink({
				value: 'no-target',
				property: { type: 'string', title: 'NoTargetCol' },
				widget: 'link',
			})
			expect(wrapper.find('[data-test="router-link"]').exists()).toBe(false)
			expect(wrapper.find('a[target="_blank"]').exists()).toBe(false)
			expect(wrapper.text()).toBe('no-target')
			const calls = warn.mock.calls.filter((c) => String(c[0]).includes('widget:"link"'))
			expect(calls.length).toBeGreaterThanOrEqual(1)
		} finally {
			warn.mockRestore()
		}
	})

	it('uses the formatter-shaped value as the link text when formatter is also set', () => {
		const wrapper = mount(CnCellRenderer, {
			propsData: {
				value: 'raw',
				property: { type: 'string' },
				widget: 'link',
				widgetProps: { route: 'X' },
				row: { id: '1' },
				formatter: 'upper',
			},
			provide: { cnFormatters: { upper: (v) => String(v).toUpperCase() } },
			stubs: { 'router-link': RouterLinkStub, RouterLink: RouterLinkStub },
		})
		expect(wrapper.find('[data-test="router-link"]').text()).toBe('RAW')
	})

	describe('a route chosen per row by a sibling field (routeField + routeMap)', () => {
		// contacts-domain 3.6: one Requester column links a person to their
		// contact page and an organisation to theirs, off `initiatorType`.
		const perRow = {
			routeField: 'initiatorType',
			routeMap: { person: 'ContactDetail', organisation: 'OrganisationDetail' },
			params: { id: 'requester' },
		}
		const requesterColumn = { route: 'CaseList', ...perRow }

		const toOf = (wrapper) => JSON.parse(wrapper.find('[data-test="router-link"]').attributes('data-to'))

		it('routes each row to the page its sibling field maps to', () => {
			const person = mountLink({
				value: 'Jan Jansen',
				widget: 'link',
				widgetProps: requesterColumn,
				row: { id: 'case-1', requester: 'p-1', initiatorType: 'person' },
			})
			const organisation = mountLink({
				value: 'Acme BV',
				widget: 'link',
				widgetProps: requesterColumn,
				row: { id: 'case-2', requester: 'o-9', initiatorType: 'organisation' },
			})
			expect(toOf(person)).toEqual({ name: 'ContactDetail', params: { id: 'p-1' } })
			expect(toOf(organisation)).toEqual({ name: 'OrganisationDetail', params: { id: 'o-9' } })
		})

		it('falls back to the fixed route when the row value has no entry', () => {
			const wrapper = mountLink({
				value: 'Unknown',
				widget: 'link',
				widgetProps: requesterColumn,
				row: { id: 'case-3', requester: 'x-1', initiatorType: 'robot' },
			})
			expect(toOf(wrapper)).toEqual({ name: 'CaseList', params: { id: 'x-1' } })
		})

		it('never uses a row value as a route name the map does not hold', () => {
			// The row says "AdminSettings"; the map does not name it, and there is
			// no fixed route, so the cell is text rather than a link there.
			const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
			try {
				const wrapper = mountLink({
					value: 'Sneaky',
					property: { type: 'string', title: 'RouteMapNoEntry' },
					widget: 'link',
					widgetProps: perRow,
					row: { id: 'case-4', requester: 'x-2', initiatorType: 'AdminSettings' },
				})
				expect(wrapper.find('[data-test="router-link"]').exists()).toBe(false)
				expect(wrapper.text()).toBe('Sneaky')
				// A row outside the map is data, not a manifest mistake: no warning.
				expect(warn.mock.calls.filter((c) => String(c[0]).includes('widget:"link"'))).toHaveLength(0)
			} finally {
				warn.mockRestore()
			}
		})

		it('only reads the map\'s own entries, not ones it inherits', () => {
			// A routeMap built in JS can carry a prototype. An inherited entry is
			// not one the author declared on this column, so it must not route.
			const inherited = Object.assign(Object.create({ robot: 'AdminSettings' }), perRow.routeMap)
			const wrapper = mountLink({
				value: 'Proto',
				property: { type: 'string', title: 'RouteMapProto' },
				widget: 'link',
				widgetProps: { ...perRow, routeMap: inherited },
				row: { id: 'case-5', requester: 'x-3', initiatorType: 'robot' },
			})
			expect(wrapper.find('[data-test="router-link"]').exists()).toBe(false)
			expect(wrapper.text()).toBe('Proto')
		})
	})

	describe('href safety', () => {
		it('does not render a row value with a javascript: scheme as a link', () => {
			const wrapper = mountLink({
				value: 'Click me',
				widget: 'link',
				widgetProps: { href: '{url}' },
				row: { id: '1', url: 'javascript:alert(1)' },
			})
			expect(wrapper.find('a').exists()).toBe(false)
			expect(wrapper.text()).toBe('Click me')
		})

		it('still renders a safe https value as an external link', () => {
			const wrapper = mountLink({
				value: 'Site',
				widget: 'link',
				widgetProps: { href: '{url}' },
				row: { id: '1', url: 'https://example.org/x' },
			})
			expect(wrapper.find('a[target="_blank"]').attributes('href')).toBe('https://example.org/x')
		})
	})
})

describe('CnCellRenderer — date-time & uri rendering', () => {
	it('renders a date-time value through NcDateTime as a Date', () => {
		const wrapper = mountRenderer({ value: '2026-06-04T10:00:00Z', property: { type: 'string', format: 'date-time' } })
		const dt = wrapper.find('time.nc-date-time')
		expect(dt.exists()).toBe(true)
		expect(dt.text()).toBe(new Date('2026-06-04T10:00:00Z').toISOString())
	})

	it('renders a dash for an empty date-time value', () => {
		const wrapper = mountRenderer({ value: null, property: { type: 'string', format: 'date-time' } })
		expect(wrapper.find('time.nc-date-time').exists()).toBe(false)
		expect(wrapper.find('.cn-cell-renderer__dash').exists()).toBe(true)
	})

	it('falls back to a dash for an unparseable date-time value', () => {
		const wrapper = mountRenderer({ value: 'not a date', property: { type: 'string', format: 'date-time' } })
		expect(wrapper.find('time.nc-date-time').exists()).toBe(false)
		expect(wrapper.find('.cn-cell-renderer__dash').exists()).toBe(true)
	})

	it('renders a uri value as an external link to itself', () => {
		const wrapper = mountRenderer({ value: 'https://example.com/x', property: { type: 'string', format: 'uri' } })
		const a = wrapper.find('a.cn-cell-renderer__link')
		expect(a.exists()).toBe(true)
		expect(a.attributes('href')).toBe('https://example.com/x')
		expect(a.attributes('target')).toBe('_blank')
	})

	it('renders a dash for an absent uri value', () => {
		const wrapper = mountRenderer({ value: null, property: { type: 'string', format: 'uri' } })
		expect(wrapper.find('a.cn-cell-renderer__link').exists()).toBe(false)
		expect(wrapper.find('.cn-cell-renderer__dash').exists()).toBe(true)
	})
})
