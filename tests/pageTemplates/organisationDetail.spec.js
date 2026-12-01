/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The library page template `cn:organisation-detail` (organisation-page-template):
 * an app instantiates it without declaring it, a list parameter spreads into
 * the page, and the expanded page reads the registered-organisation profile.
 */

const { LIBRARY_PAGE_TEMPLATES } = require('../../src/pageTemplates/index.js')
const { expandPageTemplates } = require('../../src/utils/expandPageTemplates.js')
const { validateManifestV2 } = require('../../src/utils/validateManifest.js')

/**
 * A minimal v2 manifest that instantiates the organisation page.
 *
 * @param {object} params Extra parameters.
 * @param {object} [override] The instantiation's override.
 * @return {object} The manifest.
 */
function manifestWith(params = {}, override = undefined) {
	return {
		$schema: 'https://conduction.nl/schemas/app-manifest-v2.schema.json',
		version: '1.0.0',
		menu: [],
		pages: [],
		pageInstances: [
			{
				templateRef: 'cn:organisation-detail',
				register: 'crm',
				schema: 'company',
				params: {
					id: 'CompanyDetail',
					route: '/companies/:id',
					title: 'Company',
					identifierField: 'registrationNumber',
					identifierLabel: 'Registration number',
					legalFormField: 'legalForm',
					casesList: { register: 'crm', schema: 'case', filter: { company: '@objectId' }, title: '{title}' },
					contactPersons: { id: 'company-contacts', type: 'record-list', title: 'Contact persons', content: { register: 'crm', schema: 'contact', filter: { company: '@objectId' }, title: '{name}' } },
					...params,
				},
				...(override ? { override } : {}),
			},
		],
	}
}

/**
 * The one expanded page.
 *
 * @param {object} manifest The manifest.
 * @return {object} The page.
 */
function expandedPage(manifest) {
	const result = expandPageTemplates(manifest, { throwOnError: true })
	expect(result.expandedCount).toBe(1)
	return result.pages[0]
}

/**
 * A widget of the page by id.
 *
 * @param {object} page The page.
 * @param {string} id The widget id.
 * @return {object|undefined} The widget.
 */
function widget(page, id) {
	return page.config.widgets.find((entry) => entry.id === id)
}

describe('cn:organisation-detail', () => {
	it('is shipped by the library', () => {
		expect(LIBRARY_PAGE_TEMPLATES['cn:organisation-detail']).toBeDefined()
		expect(LIBRARY_PAGE_TEMPLATES['cn:organisation-detail'].id).toBe('cn:organisation-detail')
	})

	it('expands without the manifest declaring it, bound to the app\'s register and schema', () => {
		const page = expandedPage(manifestWith())
		expect(page.id).toBe('CompanyDetail')
		expect(page.route).toBe('/companies/:id')
		expect(page.type).toBe('detail')
		expect(page.config.register).toBe('crm')
		expect(page.config.schema).toBe('company')
		expect(page.config.typePill.field).toBe('legalForm')
		expect(page.config.headerFields).toEqual([{ key: 'registrationNumber', format: 'mono' }])
	})

	it('reads the profile: establishments, officers and beneficial owners as tables of their fields', () => {
		const page = expandedPage(manifestWith())
		expect(widget(page, 'org-establishments').content.field).toBe('establishments')
		expect(widget(page, 'org-officers').content.field).toBe('officers')
		expect(widget(page, 'org-officers').content.columns.map((column) => column.path)).toEqual(['name', 'role', 'authority', 'since'])
		expect(widget(page, 'org-beneficial-owners').content.field).toBe('beneficialOwners')
		expect(widget(page, 'org-beneficial-owners').visibleWhen).toEqual({ field: 'beneficialOwners', op: 'notEmpty' })
		expect(widget(page, 'org-related').content.field).toBe('relatedOrganisations')
		const facts = widget(page, 'org-key-facts').content.fields.map((field) => field.path)
		expect(facts).toEqual(expect.arrayContaining(['registrationNumber', 'statutorySeat', 'registeredOn', 'activityCodes', 'financialYearEnd']))
	})

	it('binds the cases and contact persons the app names', () => {
		const page = expandedPage(manifestWith())
		expect(widget(page, 'org-cases').content.filter).toEqual({ company: '@objectId' })
		expect(page.config.sideColumn[0]).toBe('org-cases')
		expect(page.config.sideColumn).toContainEqual(expect.objectContaining({ id: 'company-contacts' }))
	})

	it('drops an optional parameter that is absent, and spreads none of the absent lists', () => {
		const page = expandedPage(manifestWith())
		expect(page.config).not.toHaveProperty('breadcrumb')
		expect(page.config.headerActions).toEqual([])
		expect(page.config.sideColumn).toEqual(['org-cases', expect.objectContaining({ id: 'company-contacts' }), 'org-related'])
		const facts = widget(page, 'org-key-facts').content.fields
		expect(facts.find((field) => field.path === 'financialYearEnd')).not.toHaveProperty('map')
	})

	it('spreads the app\'s own cards, tabs, actions and facts into the page', () => {
		const page = expandedPage(manifestWith({
			headerActions: [{ id: 'log-contact', type: 'open-form', label: 'Log contact' }],
			quickActions: ['log-contact'],
			widgets: [{ id: 'company-moments', type: 'record-list', title: 'Contact moments', content: {} }],
			overviewWidgetIds: ['company-moments'],
			sideCards: ['company-moments'],
			tabs: [{ widgetId: 'company-moments', label: 'Contact moments' }],
			keyFacts: [{ path: 'email', label: 'E-mail' }],
			financialYearEndLabels: { '12-31': 'Calendar year' },
		}))
		expect(page.config.headerActions.map((action) => action.id)).toEqual(['log-contact'])
		expect(page.config.quickActions).toEqual(['log-contact'])
		expect(widget(page, 'company-moments')).toBeDefined()
		expect(page.config.sideColumn).toEqual(['org-cases', 'company-moments', expect.objectContaining({ id: 'company-contacts' }), 'org-related'])
		const tabs = widget(page, 'org-panels').content.tabs
		expect(tabs[0].widgetIds).toEqual(['org-key-facts', 'org-establishments', 'org-officers', 'org-beneficial-owners', 'company-moments'])
		expect(tabs.map((tab) => tab.label)).toEqual(['Overview', 'Establishments', 'Officers', 'Beneficial owners', 'Contact moments', 'History'])
		const facts = widget(page, 'org-key-facts').content.fields
		expect(facts[facts.length - 1]).toEqual({ path: 'email', label: 'E-mail' })
		expect(facts.find((field) => field.path === 'financialYearEnd').map).toEqual({ '12-31': 'Calendar year' })
	})

	it('names a missing required parameter', () => {
		const manifest = manifestWith()
		delete manifest.pageInstances[0].params.identifierField
		const result = expandPageTemplates(manifest)
		expect(result.expandedCount).toBe(0)
		expect(result.errors.join('\n')).toMatch(/requires parameter "identifierField"/)
	})

	it('lets an override patch one widget by id', () => {
		const page = expandedPage(manifestWith({}, { config: { widgets: [{ id: 'org-officers', title: 'Board' }] } }))
		expect(widget(page, 'org-officers').title).toBe('Board')
		expect(widget(page, 'org-officers').content.field).toBe('officers')
	})

	it('yields a page the v2 manifest validator accepts, and the validator resolves the library ref', () => {
		const manifest = manifestWith()
		const before = validateManifestV2(manifest)
		expect(before.errors.filter((error) => /templateRef/.test(error))).toEqual([])
		const expanded = expandPageTemplates(manifest, { throwOnError: true }).manifest
		const after = validateManifestV2(expanded)
		expect(after.errors).toEqual([])
	})

	it('prefers a manifest template with the same id over the library one', () => {
		const manifest = manifestWith()
		manifest.pageTemplates = [{ id: 'cn:organisation-detail', params: [{ name: 'id', required: true }], page: { id: '{{id}}', route: '/x/:id', type: 'detail', title: 'Own', config: {} } }]
		const page = expandedPage(manifest)
		expect(page.title).toBe('Own')
	})
})

describe('expandPageTemplates list spread', () => {
	it('spreads a list parameter into an array, and a non-list value as one entry', () => {
		const manifest = {
			pageTemplates: [{
				id: 't',
				params: [{ name: 'id', required: true }, { name: 'extra' }, { name: 'one' }],
				page: { id: '{{id}}', route: '/t', type: 'index', title: 'T', config: { columns: ['a', '{{...extra}}', '{{...one}}', 'z'] } },
			}],
			pageInstances: [{ templateRef: 't', params: { id: 'T', extra: ['b', 'c'], one: 'd' } }],
		}
		const result = expandPageTemplates(manifest, { throwOnError: true })
		expect(result.pages[0].config.columns).toEqual(['a', 'b', 'c', 'd', 'z'])
	})

	it('names a spread of an undeclared parameter', () => {
		const manifest = {
			pageTemplates: [{ id: 't', params: [{ name: 'id', required: true }], page: { id: '{{id}}', route: '/t', type: 'index', title: 'T', config: { columns: ['{{...nope}}'] } } }],
			pageInstances: [{ templateRef: 't', params: { id: 'T' } }],
		}
		const result = expandPageTemplates(manifest)
		expect(result.errors.join('\n')).toMatch(/"\{\{nope\}\}" is not a declared parameter/)
	})
})
