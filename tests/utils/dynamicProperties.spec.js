// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2

import {
	dateAfter,
	definitionIdFromKey,
	definitionQueryParams,
	DYNAMIC_KEY_PREFIX,
	extendsFormDeclarations,
	isDynamicKey,
	mergeValueArray,
	prefillDeclarations,
	prefillValues,
	propertiesFromDefinitions,
	splitDynamicFormData,
	storedAnswersFor,
	valueRecordsFor,
} from '../../src/utils/dynamicProperties.js'
import { fieldsFromSchema } from '../../src/utils/schema.js'

/** The dossiq case → caseType → propertyDefinition → caseProperty shape. */
const CASE_CONFIG = {
	definitions: { schema: 'propertyDefinition', filter: { caseType: '$value' } },
	values: {
		schema: 'caseProperty',
		objectRef: 'case',
		definitionRef: 'propertyDefinition',
		valueKey: 'value',
	},
}

describe('extendsFormDeclarations', () => {
	it('finds the driving property that carries the declaration', () => {
		const schema = {
			properties: {
				title: { type: 'string' },
				caseType: { type: 'string', $ref: 'caseType', 'x-openregister-extends-form': CASE_CONFIG },
			},
		}
		expect(extendsFormDeclarations(schema)).toEqual([{ key: 'caseType', config: CASE_CONFIG }])
	})

	it('returns nothing for the overwhelming majority of schemas, which declare none', () => {
		expect(extendsFormDeclarations({ properties: { title: { type: 'string' } } })).toEqual([])
		expect(extendsFormDeclarations(null)).toEqual([])
		expect(extendsFormDeclarations({})).toEqual([])
	})

	it('ignores a declaration with no definitions schema, rather than fetching nothing forever', () => {
		const schema = { properties: { caseType: { 'x-openregister-extends-form': { values: {} } } } }
		expect(extendsFormDeclarations(schema)).toEqual([])
	})

	it('returns every declaration when a schema has more than one', () => {
		const second = { definitions: { schema: 'segmentField', filter: { segment: '$value' } } }
		const schema = {
			properties: {
				caseType: { 'x-openregister-extends-form': CASE_CONFIG },
				segment: { 'x-openregister-extends-form': second },
			},
		}
		expect(extendsFormDeclarations(schema).map((d) => d.key)).toEqual(['caseType', 'segment'])
	})
})

describe('definitionQueryParams', () => {
	it('substitutes $value with the driving property value', () => {
		const params = definitionQueryParams(CASE_CONFIG, 'uuid-of-case-type')
		expect(params).toEqual({ _limit: 100, caseType: 'uuid-of-case-type' })
	})

	it('caps the fetch even when the declaration carries no filter', () => {
		expect(definitionQueryParams({ definitions: { schema: 'x' } }, 'v')).toEqual({ _limit: 100 })
	})

	it('drops a token it could not resolve instead of filtering on the literal', () => {
		// An unresolved `@object.missing` reaching the API returns zero rows,
		// which is indistinguishable from a case type that has no extra fields.
		const config = { definitions: { schema: 'x', filter: { caseType: '$value', other: '@object.missing' } } }
		const params = definitionQueryParams(config, 'v', {})
		expect(params.caseType).toBe('v')
		expect(params.other).toBeUndefined()
	})

	it('resolves a token against the form data alongside $value', () => {
		const config = { definitions: { schema: 'x', filter: { caseType: '$value', tenant: '@object.tenant' } } }
		const params = definitionQueryParams(config, 'v', { tenant: 'gemeente-a' })
		expect(params).toEqual({ _limit: 100, caseType: 'v', tenant: 'gemeente-a' })
	})

	it('expands an operator filter into bracket params', () => {
		const config = { definitions: { schema: 'x', filter: { validFrom: { lte: '2026-01-01' } } } }
		expect(definitionQueryParams(config, 'v')).toEqual({ _limit: 100, 'validFrom[lte]': '2026-01-01' })
	})
})

describe('propertiesFromDefinitions', () => {
	const definitions = [
		{ id: 'def-1', name: 'Plafond', propertyType: 'number', isRequired: true, description: 'Grant ceiling' },
		{ id: 'def-2', name: 'Doelgroep', propertyType: 'enum', enumValues: ['Cultuur', 'Sport'], defaultValue: 'Sport' },
		{ id: 'def-3', name: 'Startdatum', propertyType: 'date' },
	]

	it('keys each property by its definition id, never the admin-authored name', () => {
		// A definition called `title` or `status` is not merely possible, it is
		// likely — and unprefixed it would silently overwrite the real field.
		const { properties } = propertiesFromDefinitions(definitions, CASE_CONFIG)
		expect(Object.keys(properties)).toEqual([
			`${DYNAMIC_KEY_PREFIX}def-1`,
			`${DYNAMIC_KEY_PREFIX}def-2`,
			`${DYNAMIC_KEY_PREFIX}def-3`,
		])
	})

	it('maps each declared type onto a JSON Schema type and format', () => {
		const { properties } = propertiesFromDefinitions(definitions, CASE_CONFIG)
		expect(properties[`${DYNAMIC_KEY_PREFIX}def-1`]).toMatchObject({ type: 'number', title: 'Plafond' })
		expect(properties[`${DYNAMIC_KEY_PREFIX}def-2`]).toMatchObject({ type: 'string', enum: ['Cultuur', 'Sport'], default: 'Sport' })
		expect(properties[`${DYNAMIC_KEY_PREFIX}def-3`]).toMatchObject({ type: 'string', format: 'date' })
	})

	it('reports the required definitions as the schema required list', () => {
		const { required } = propertiesFromDefinitions(definitions, CASE_CONFIG)
		expect(required).toEqual([`${DYNAMIC_KEY_PREFIX}def-1`])
	})

	it('orders the fields after the schema own, in definition order', () => {
		const { properties } = propertiesFromDefinitions(definitions, CASE_CONFIG, { orderFrom: 1000 })
		expect(properties[`${DYNAMIC_KEY_PREFIX}def-1`].order).toBe(1000)
		expect(properties[`${DYNAMIC_KEY_PREFIX}def-3`].order).toBe(1002)
	})

	it('skips a record with no id, which has nothing stable to key an answer against', () => {
		const { properties } = propertiesFromDefinitions([{ name: 'Orphan' }], CASE_CONFIG)
		expect(Object.keys(properties)).toEqual([])
	})

	it('falls back to a string field for a type nothing maps', () => {
		const { properties } = propertiesFromDefinitions([{ id: 'x', name: 'Odd', propertyType: 'quaternion' }], CASE_CONFIG)
		expect(properties[`${DYNAMIC_KEY_PREFIX}x`].type).toBe('string')
	})

	it('honours a per-schema map instead of the dossiq field names', () => {
		const config = { definitions: { schema: 'productField' }, map: { title: 'label', type: 'kind', required: 'mandatory' } }
		const { properties, required } = propertiesFromDefinitions(
			[{ id: 'p1', label: 'Colour', kind: 'string', mandatory: true }],
			config,
		)
		expect(properties[`${DYNAMIC_KEY_PREFIX}p1`].title).toBe('Colour')
		expect(required).toEqual([`${DYNAMIC_KEY_PREFIX}p1`])
	})

	it('produces properties the ordinary field engine understands', () => {
		// The whole point: a dynamic field is not a second kind of field, so it
		// must survive fieldsFromSchema with widgets and required-marking intact.
		const { properties, required } = propertiesFromDefinitions(definitions, CASE_CONFIG)
		const fields = fieldsFromSchema({ properties, required })
		expect(fields.map((f) => f.widget)).toEqual(['number', 'select', 'date'])
		expect(fields.map((f) => f.label)).toEqual(['Plafond', 'Doelgroep', 'Startdatum'])
		expect(fields[0].required).toBe(true)
		expect(fields[1].required).toBe(false)
	})
})

describe('propertiesFromDefinitions: list fields', () => {
	const config = { ...CASE_CONFIG, map: { title: 'name', type: 'propertyType', items: 'items' } }
	const instruments = {
		id: 'def-i',
		name: 'instrumenten',
		propertyType: 'array',
		items: {
			type: 'object',
			properties: {
				kind: { type: 'string', title: 'Soort' },
				budget: { type: 'number', title: 'Budget' },
			},
		},
	}
	const parties = { id: 'def-p', name: 'samenwerkendePartijen', propertyType: 'array', items: { type: 'string' } }

	it('carries the shape of one entry onto a list field', () => {
		const { properties } = propertiesFromDefinitions([instruments, parties], config)
		expect(properties[`${DYNAMIC_KEY_PREFIX}def-i`].items).toEqual(instruments.items)
		expect(properties[`${DYNAMIC_KEY_PREFIX}def-p`].items).toEqual({ type: 'string' })
	})

	it('edits a list of records row by row, and a list of words as tags', () => {
		const { properties } = propertiesFromDefinitions([instruments, parties], config)
		const fields = fieldsFromSchema({ properties, required: [] })
		expect(fields.map((f) => f.widget)).toEqual(['sub-objects', 'tags'])
		expect(Object.keys(fields[0].items.properties)).toEqual(['kind', 'budget'])
	})

	it('ignores an entry shape on a field that is not a list', () => {
		const { properties } = propertiesFromDefinitions([{ id: 'def-s', name: 'x', propertyType: 'string', items: { type: 'string' } }], config)
		expect(properties[`${DYNAMIC_KEY_PREFIX}def-s`].items).toBeUndefined()
	})
})

describe('splitDynamicFormData', () => {
	it('keeps the object own fields apart from the answers', () => {
		const { base, answers } = splitDynamicFormData({
			title: 'Aanvraag',
			caseType: 'ct-1',
			[`${DYNAMIC_KEY_PREFIX}def-1`]: 50000,
		})
		expect(base).toEqual({ title: 'Aanvraag', caseType: 'ct-1' })
		expect(answers).toEqual([{ definitionId: 'def-1', value: 50000 }])
	})

	it('returns no answers for a schema that declares none', () => {
		const { base, answers } = splitDynamicFormData({ title: 'x' })
		expect(base).toEqual({ title: 'x' })
		expect(answers).toEqual([])
	})

	it('survives an empty payload', () => {
		expect(splitDynamicFormData(null)).toEqual({ base: {}, answers: [] })
	})
})

describe('valueRecordsFor', () => {
	it('builds one row per answered question against the saved object', () => {
		const rows = valueRecordsFor(
			[{ definitionId: 'def-1', value: 50000 }, { definitionId: 'def-2', value: 'Cultuur' }],
			CASE_CONFIG,
			'case-uuid',
		)
		expect(rows).toEqual([
			{ case: 'case-uuid', propertyDefinition: 'def-1', value: '50000' },
			{ case: 'case-uuid', propertyDefinition: 'def-2', value: 'Cultuur' },
		])
	})

	it('writes no row for an unanswered question', () => {
		const rows = valueRecordsFor(
			[{ definitionId: 'a', value: '' }, { definitionId: 'b', value: null }, { definitionId: 'c', value: 0 }],
			CASE_CONFIG,
			'case-uuid',
		)
		expect(rows.map((r) => r.propertyDefinition)).toEqual(['c'])
	})

	it('serialises a non-scalar answer rather than dropping it', () => {
		const rows = valueRecordsFor([{ definitionId: 'j', value: { a: 1 } }], CASE_CONFIG, 'case-uuid')
		expect(rows[0].value).toBe('{"a":1}')
	})

	it('writes nothing when the declaration names no value schema', () => {
		expect(valueRecordsFor([{ definitionId: 'a', value: 'x' }], { definitions: {} }, 'id')).toEqual([])
	})

	it('writes nothing without a saved object to point at', () => {
		expect(valueRecordsFor([{ definitionId: 'a', value: 'x' }], CASE_CONFIG, '')).toEqual([])
	})
})

describe('isDynamicKey / definitionIdFromKey', () => {
	it('recognises a dynamic key and reads its definition id back', () => {
		expect(isDynamicKey(`${DYNAMIC_KEY_PREFIX}abc`)).toBe(true)
		expect(definitionIdFromKey(`${DYNAMIC_KEY_PREFIX}abc`)).toBe('abc')
	})

	it('leaves an ordinary key alone', () => {
		expect(isDynamicKey('title')).toBe(false)
		expect(definitionIdFromKey('title')).toBe('')
	})
})

describe('prefillDeclarations', () => {
	const withPrefill = (fields) => ({
		properties: {
			caseType: { type: 'string', 'x-openregister-prefill': { fields } },
			title: { type: 'string' },
		},
	})

	it('finds the property that declares a fields map', () => {
		const decls = prefillDeclarations(withPrefill({ title: 'title' }))
		expect(decls).toHaveLength(1)
		expect(decls[0].key).toBe('caseType')
		expect(decls[0].config.fields).toEqual({ title: 'title' })
	})

	it('ignores a declaration with no fields to copy', () => {
		expect(prefillDeclarations(withPrefill({}))).toEqual([])
		expect(prefillDeclarations({
			properties: { caseType: { 'x-openregister-prefill': {} } },
		})).toEqual([])
	})

	it('returns nothing for a schema that declares none', () => {
		expect(prefillDeclarations({ properties: { title: { type: 'string' } } })).toEqual([])
		expect(prefillDeclarations(null)).toEqual([])
		expect(prefillDeclarations({})).toEqual([])
	})
})

describe('prefillValues', () => {
	const config = {
		fields: { title: 'title', status: 'initialStatus', assignee: 'defaultAssignee' },
	}

	it('maps each target field to the chosen record value', () => {
		const record = {
			title: 'Subsidie',
			initialStatus: 'status-1',
			defaultAssignee: 'jdoe',
		}
		expect(prefillValues(record, config)).toEqual({
			title: 'Subsidie',
			status: 'status-1',
			assignee: 'jdoe',
		})
	})

	it('skips a source the record leaves empty rather than blanking the target', () => {
		// A case type with no default assignee must not clear an assignee; it
		// simply has no opinion about that field.
		const record = { title: 'Subsidie', initialStatus: '', defaultAssignee: null }
		expect(prefillValues(record, config)).toEqual({ title: 'Subsidie' })
	})

	it('skips an empty array, which carries no more information than a blank', () => {
		expect(prefillValues({ tags: [] }, { fields: { labels: 'tags' } })).toEqual({})
	})

	it('turns a duration into the date that long after today for a dateAfter source', () => {
		// dossiq#5327: the case type's processing term fills the planned end date.
		const term = { fields: { plannedEndDate: { from: 'processingDeadline', as: 'dateAfter' }, title: 'title' } }
		const today = new Date(2026, 11, 8)
		expect(prefillValues({ title: 'Woo-verzoek', processingDeadline: 'P28D' }, term, today))
			.toEqual({ title: 'Woo-verzoek', plannedEndDate: '2027-01-05' })
	})

	it('yields nothing for a dateAfter source the record cannot answer as a duration', () => {
		const term = { fields: { plannedEndDate: { from: 'processingDeadline', as: 'dateAfter' } } }
		const today = new Date(2026, 11, 8)
		expect(prefillValues({ processingDeadline: '' }, term, today)).toEqual({})
		expect(prefillValues({ processingDeadline: '28 days' }, term, today)).toEqual({})
		expect(prefillValues({ processingDeadline: 'P28D' }, { fields: { plannedEndDate: { from: 'processingDeadline' } } }, today)).toEqual({})
	})

	it('returns nothing without a record or a fields map', () => {
		expect(prefillValues(null, config)).toEqual({})
		expect(prefillValues({ title: 'x' }, {})).toEqual({})
		expect(prefillValues({ title: 'x' }, null)).toEqual({})
	})
})

describe('propertiesFromDefinitions field titles', () => {
	const titleFor = (name) => {
		const { properties } = propertiesFromDefinitions(
			[{ id: 'd1', name, propertyType: 'string' }],
			{ map: { title: 'name', type: 'propertyType' } },
		)
		return properties['x-prop:d1'].title
	}

	it('makes an identifier-shaped name readable', () => {
		// Real seeded dossiq data, which rendered verbatim on the form.
		expect(titleFor('auditorsStatementThreshold')).toBe('Auditors statement threshold')
		expect(titleFor('interimReportTermWeeks')).toBe('Interim report term weeks')
		expect(titleFor('targetGroup')).toBe('Target group')
	})

	it('capitalises a single lower-case word', () => {
		expect(titleFor('plafond')).toBe('Plafond')
	})

	it('keeps an acronym whole', () => {
		expect(titleFor('defaultBSNPolicy')).toBe('Default BSN policy')
	})

	it('splits snake_case and kebab-case too', () => {
		expect(titleFor('grant_ceiling')).toBe('Grant ceiling')
		expect(titleFor('grant-ceiling')).toBe('Grant ceiling')
	})

	it('leaves a label someone actually wrote completely alone', () => {
		// Contains a space, so it is a label and not an identifier. Note the
		// casing is preserved exactly, including the lower-case start.
		expect(titleFor('maximaal aantal m2')).toBe('maximaal aantal m2')
		expect(titleFor('Plafond per aanvraag')).toBe('Plafond per aanvraag')
	})
})

describe('propertiesFromDefinitions: hideOnCreate', () => {
	const { propertiesFromDefinitions: build } = require('../../src/utils/dynamicProperties.js')
	const records = [
		{ id: 'a', name: 'Shown', propertyType: 'string' },
		{ id: 'b', name: 'Filled by the app', propertyType: 'date', isRequired: true, hideOnCreate: true },
		{ id: 'c', name: 'Mapped flag', propertyType: 'string', autoFilled: true },
	]

	it('drops a hideOnCreate definition, and its required mark, on a create form only', () => {
		const create = build(records, {}, { create: true })
		expect(Object.values(create.properties).map((p) => p.title)).toEqual(['Shown', 'Mapped flag'])
		expect(create.required).toEqual([])
		expect(Object.keys(build(records).properties)).toHaveLength(3)
	})

	it('reads the flag from the field config.map.hideOnCreate names', () => {
		const create = build(records, { map: { hideOnCreate: 'autoFilled' } }, { create: true })
		expect(Object.values(create.properties).map((p) => p.title)).toEqual(['Shown', 'Filled by the app'])
	})
})

/** dossiq's case declaration: the answers live on the case itself, in `properties`. */
const ARRAY_CONFIG = {
	definitions: { schema: 'propertyDefinition', filter: { caseType: '$value' } },
	values: {
		mode: 'array',
		arrayKey: 'properties',
		definitionRef: 'propertyDefinition',
		nameKey: 'name',
		valueKey: 'value',
	},
}

describe('storedAnswersFor', () => {
	const properties = {
		'x-prop:def-n': { type: 'number' },
		'x-prop:def-b': { type: 'boolean' },
		'x-prop:def-l': { type: 'array', items: { type: 'object', properties: { kind: { type: 'string' } } } },
		'x-prop:def-s': { type: 'string', format: 'date' },
		'x-prop:def-e': { type: 'string' },
	}
	const record = {
		properties: [
			{ propertyDefinition: 'def-n', name: 'Plafond', value: '50000' },
			{ propertyDefinition: 'def-b', name: 'Spoed', value: 'false' },
			{ propertyDefinition: 'def-l', name: 'Instrumenten', value: '[{"kind":"jobcoach"}]' },
			{ propertyDefinition: 'def-s', name: 'Ontvangen op', value: '2026-10-01' },
			{ propertyDefinition: 'def-e', name: 'Leeg', value: '' },
			{ propertyDefinition: 'def-gone', name: 'Weg', value: 'x' },
		],
	}

	it('reads each stored answer for its field type, keyed like the form', () => {
		expect(storedAnswersFor(record, ARRAY_CONFIG, properties)).toEqual({
			'x-prop:def-n': 50000,
			'x-prop:def-b': false,
			'x-prop:def-l': [{ kind: 'jobcoach' }],
			'x-prop:def-s': '2026-10-01',
		})
	})

	it('keeps a stored text that does not parse for its type as it is', () => {
		const odd = { properties: [{ propertyDefinition: 'def-n', value: 'veel' }, { propertyDefinition: 'def-l', value: 'not json' }] }
		expect(storedAnswersFor(odd, ARRAY_CONFIG, properties)).toEqual({ 'x-prop:def-n': 'veel', 'x-prop:def-l': 'not json' })
	})

	it('reads nothing for a declaration that stores child records, or a record without answers', () => {
		expect(storedAnswersFor(record, CASE_CONFIG, properties)).toEqual({})
		expect(storedAnswersFor({}, ARRAY_CONFIG, properties)).toEqual({})
		expect(storedAnswersFor(null, ARRAY_CONFIG, properties)).toEqual({})
	})
})

describe('mergeValueArray', () => {
	const definitions = [{ id: 'def-1', name: 'Plafond' }, { id: 'def-2', name: 'Doelgroep' }]
	const stored = [
		{ propertyDefinition: 'def-1', name: 'Plafond (oude naam)', value: '50000' },
		{ propertyDefinition: 'def-old', name: 'Niet meer gevraagd', value: 'blijft' },
	]

	it('keeps an unchanged answer as stored, replaces a changed one, adds a new one, keeps what the form did not ask', () => {
		const merged = mergeValueArray(stored, [
			{ definitionId: 'def-1', value: 50000 },
			{ definitionId: 'def-2', value: 'Sport' },
		], ARRAY_CONFIG, definitions)
		expect(merged).toEqual([
			stored[0],
			stored[1],
			{ propertyDefinition: 'def-2', name: 'Doelgroep', value: 'Sport' },
		])
	})

	it('replaces a changed answer in place and drops a cleared one', () => {
		const merged = mergeValueArray(stored, [
			{ definitionId: 'def-1', value: 60000 },
		], ARRAY_CONFIG, definitions)
		expect(merged).toEqual([
			{ propertyDefinition: 'def-1', name: 'Plafond', value: '60000' },
			stored[1],
		])
		expect(mergeValueArray(stored, [{ definitionId: 'def-1', value: '' }], ARRAY_CONFIG, definitions))
			.toEqual([stored[1]])
	})

	it('treats a list answer equal to its stored JSON as unchanged', () => {
		const list = [{ propertyDefinition: 'def-1', value: '[ {"kind": "jobcoach"} ]' }]
		expect(mergeValueArray(list, [{ definitionId: 'def-1', value: [{ kind: 'jobcoach' }] }], ARRAY_CONFIG, definitions))
			.toEqual(list)
	})

	it('builds the array from nothing on a new record, writing no entry for an empty answer', () => {
		expect(mergeValueArray(undefined, [
			{ definitionId: 'def-1', value: 1 },
			{ definitionId: 'def-2', value: [] },
		], ARRAY_CONFIG, definitions)).toEqual([{ propertyDefinition: 'def-1', name: 'Plafond', value: '1' }])
	})
})

describe('propertiesFromDefinitions: a definition\'s own label and order', () => {
	const fields = (definitions) => Object.values(propertiesFromDefinitions(definitions).properties)
		.sort((a, b) => a.order - b.order)
		.map((prop) => prop.title)

	it('shows the label a definition carries, else its name made readable (DqNieuweZaak "Soort verzoeker")', () => {
		expect(fields([
			{ id: 'a', name: 'verzoekerType', title: 'Soort verzoeker', propertyType: 'enum' },
			{ id: 'b', name: 'periodeVan', propertyType: 'date' },
			{ id: 'c', name: 'onderwerp', title: '  ', propertyType: 'string' },
		])).toEqual(['Soort verzoeker', 'Periode van', 'Onderwerp'])
	})

	it('places definitions by their order, those without one after, as given', () => {
		expect(fields([
			{ id: 'a', name: 'verzoekerNaam', title: 'Naam verzoeker', order: 2 },
			{ id: 'b', name: 'receiptDate' },
			{ id: 'c', name: 'onderwerp', title: 'Onderwerp', order: 1 },
			{ id: 'd', name: 'extra' },
		])).toEqual(['Onderwerp', 'Naam verzoeker', 'Receipt date', 'Extra'])
	})

	it('hands a definition\'s option labels to the form (DqNieuweZaak "Digitaal", not "digitaal")', () => {
		const { properties } = propertiesFromDefinitions([
			{ id: 'v', name: 'gewensteVorm', propertyType: 'enum', enumValues: ['papier', 'digitaal'], enumLabels: { papier: 'Papier', digitaal: 'Digitaal' } },
			{ id: 'w', name: 'plain', propertyType: 'enum', enumValues: ['a'] },
		])
		expect(Object.values(properties).map((prop) => prop.enumLabels)).toEqual([{ papier: 'Papier', digitaal: 'Digitaal' }, undefined])
	})
})

describe('dateAfter', () => {
	const today = new Date(2026, 11, 8)

	it('counts days, weeks, months and years from today', () => {
		expect(dateAfter('P28D', today)).toBe('2027-01-05')
		expect(dateAfter('P6W', today)).toBe('2027-01-19')
		expect(dateAfter('P1M', today)).toBe('2027-01-08')
		expect(dateAfter('P1Y2M', today)).toBe('2028-02-08')
		expect(dateAfter('P8WT0H', today)).toBe('2027-02-02')
	})

	it('lands a month after the 31st on the last day of a shorter month', () => {
		expect(dateAfter('P1M', new Date(2027, 0, 31))).toBe('2027-02-28')
	})

	it('answers undefined for anything that is no date duration', () => {
		expect(dateAfter('', today)).toBeUndefined()
		expect(dateAfter('P', today)).toBeUndefined()
		expect(dateAfter('PT8H', today)).toBeUndefined()
		expect(dateAfter(28, today)).toBeUndefined()
		expect(dateAfter(null, today)).toBeUndefined()
	})
})

describe('propertiesFromDefinitions: a registry-backed field (dossiq#3188)', () => {
	const config = { map: { 'x-openregister-property-source': 'propertySource' } }

	it('binds a definition naming a provider to that provider, and the form draws the type-ahead', () => {
		const { properties } = propertiesFromDefinitions([
			{ id: 'adres', name: 'adres', propertyType: 'string', propertySource: 'bag' },
			{ id: 'plain', name: 'plain', propertyType: 'string', propertySource: '' },
		], config)
		expect(properties[DYNAMIC_KEY_PREFIX + 'adres']['x-openregister-property-source']).toEqual({ provider: 'bag' })
		expect(properties[DYNAMIC_KEY_PREFIX + 'plain']['x-openregister-property-source']).toBeUndefined()
		const fields = fieldsFromSchema({ properties })
		const adres = fields.find((field) => field.key === DYNAMIC_KEY_PREFIX + 'adres')
		expect(adres.widget).toBe('property-source')
		expect(adres.propertySource).toEqual({ provider: 'bag', mode: 'live', config: {} })
	})

	it('copies a full declaration and ignores one without a provider', () => {
		const { properties } = propertiesFromDefinitions([
			{ id: 'k', name: 'kvk', propertySource: { provider: 'kvk', mode: 'default', config: { field: 'kvkNummer' } } },
			{ id: 'x', name: 'x', propertySource: { mode: 'live' } },
		], config)
		expect(properties[DYNAMIC_KEY_PREFIX + 'k']['x-openregister-property-source']).toEqual({ provider: 'kvk', mode: 'default', config: { field: 'kvkNummer' } })
		expect(properties[DYNAMIC_KEY_PREFIX + 'x']['x-openregister-property-source']).toBeUndefined()
	})

	it('does not bind without the role in the map', () => {
		const { properties } = propertiesFromDefinitions([{ id: 'adres', name: 'adres', propertySource: 'bag' }])
		expect(properties[DYNAMIC_KEY_PREFIX + 'adres']['x-openregister-property-source']).toBeUndefined()
	})
})

describe('propertiesFromDefinitions: readOnlyWhen', () => {
	const when = { field: 'originSystem', op: 'notEmpty' }

	it('carries a mapped condition and hint onto the property', () => {
		const { properties } = propertiesFromDefinitions([
			{ id: 'p1', name: 'publishTarget', readOnlyWhen: when, readOnlyHint: 'Synced from another tracker.' },
		])
		const prop = properties[DYNAMIC_KEY_PREFIX + 'p1']
		expect(prop.readOnlyWhen).toEqual(when)
		expect(prop.readOnlyHint).toBe('Synced from another tracker.')
	})

	it('leaves a definition without a condition editable', () => {
		const { properties } = propertiesFromDefinitions([{ id: 'p2', name: 'title', readOnlyHint: 'orphan hint' }])
		const prop = properties[DYNAMIC_KEY_PREFIX + 'p2']
		expect(prop.readOnlyWhen).toBeUndefined()
		expect(prop.readOnlyHint).toBeUndefined()
	})

	it('reaches the resolved field, where a form can evaluate it', () => {
		const { properties } = propertiesFromDefinitions([
			{ id: 'p3', name: 'status', readOnlyWhen: when, readOnlyHint: 'Locked.' },
		])
		const [field] = fieldsFromSchema({ properties }, { form: true })
		expect(field.readOnlyWhen).toEqual(when)
		expect(field.readOnlyHint).toBe('Locked.')
	})
})
