/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * @spec openspec/changes/archive/2026-12-05-index-ref-column-labels/tasks.md#task-1
 */
import { createRefLabelResolver, pickRefLabel } from '../../src/composables/useRefLabels.js'

function makeStore(rows) {
	const registry = {}
	return {
		objects: {},
		objectTypeRegistry: registry,
		registerObjectType: jest.fn((slug, schema, register) => { registry[slug] = { schema, register } }),
		fetchCollectionForOptions: jest.fn(async (type, params) => {
			const wanted = String(params._ids).split(',')
			return rows.filter((r) => wanted.includes(r.id))
		}),
	}
}

const cases = [{ id: 'c1', title: 'Case one' }, { id: 'c2', title: 'Case two' }, { id: 'c3', name: 'Third' }]

describe('createRefLabelResolver', () => {
	it('sends one request per schema for the distinct ids', async () => {
		const store = makeStore(cases)
		const resolver = createRefLabelResolver(() => store)
		const out = await resolver.resolve('dossiq', 'case', ['c1', 'c2', 'c1', 'c3', 'c2'], 'title')
		expect(store.fetchCollectionForOptions).toHaveBeenCalledTimes(1)
		expect(store.fetchCollectionForOptions.mock.calls[0][1]._ids).toBe('c1,c2,c3')
		expect(out).toEqual({ c1: 'Case one', c2: 'Case two', c3: 'Third' })
	})

	it('caches per register and schema and refetches after invalidate', async () => {
		const store = makeStore(cases)
		const resolver = createRefLabelResolver(() => store)
		await resolver.resolve('dossiq', 'case', ['c1'], 'title')
		await resolver.resolve('dossiq', 'case', ['c1', 'c2'], 'title')
		expect(store.fetchCollectionForOptions).toHaveBeenCalledTimes(2)
		expect(store.fetchCollectionForOptions.mock.calls[1][1]._ids).toBe('c2')
		resolver.invalidate('dossiq', 'case')
		await resolver.resolve('dossiq', 'case', ['c1'], 'title')
		expect(store.fetchCollectionForOptions).toHaveBeenCalledTimes(3)
	})

	it('resolves a deleted reference to null without throwing', async () => {
		const store = makeStore(cases)
		const out = await createRefLabelResolver(() => store).resolve('dossiq', 'case', ['c1', 'gone'], 'title')
		expect(out).toEqual({ c1: 'Case one', gone: null })
	})

	it('resolves to null when the request fails or there is no store', async () => {
		const store = makeStore(cases)
		store.fetchCollectionForOptions.mockRejectedValue(new Error('boom'))
		expect(await createRefLabelResolver(() => store).resolve('dossiq', 'case', ['c1'], 'title')).toEqual({ c1: null })
		expect(await createRefLabelResolver(() => null).resolve('dossiq', 'case', ['c1'], 'title')).toEqual({ c1: null })
	})
})

describe('createRefLabelResolver per-tick batch', () => {
	/** @spec openspec/changes/archive/2026-12-06-ref-labels-batched-per-tick/tasks.md#task-1 */
	const statuses = [{ id: 's1', title: 'Open', colour: 'green' }, { id: 's2', name: 'Closed', colour: 'red' }]

	it('reads a label and a strict field made in the same tick with one request', async () => {
		const store = makeStore(statuses)
		const resolver = createRefLabelResolver(() => store)
		const [labels, colours] = await Promise.all([
			resolver.resolve('dossiq', 'status', ['s1'], 'title'),
			resolver.resolve('dossiq', 'status', ['s1', 's2'], 'colour', { strict: true }),
		])
		expect(store.fetchCollectionForOptions).toHaveBeenCalledTimes(1)
		const params = store.fetchCollectionForOptions.mock.calls[0][1]
		expect(params._ids).toBe('s1,s2')
		expect(params._limit).toBe(2)
		expect(params._fields.split(',').sort()).toEqual(['colour', 'name', 'title'])
		expect(labels).toEqual({ s1: 'Open' })
		expect(colours).toEqual({ s1: 'green', s2: 'red' })
	})

	it('keeps a strict field from falling back to the title on a shared read', async () => {
		const store = makeStore([{ id: 's3', title: 'No colour' }])
		const resolver = createRefLabelResolver(() => store)
		const [labels, colours] = await Promise.all([
			resolver.resolve('dossiq', 'status', ['s3'], 'title'),
			resolver.resolve('dossiq', 'status', ['s3'], 'colour', { strict: true }),
		])
		expect(store.fetchCollectionForOptions).toHaveBeenCalledTimes(1)
		expect(labels).toEqual({ s3: 'No colour' })
		expect(colours).toEqual({ s3: null })
	})

	it('sends one request per object type in the same tick', async () => {
		const store = makeStore([...cases, ...statuses])
		const resolver = createRefLabelResolver(() => store)
		await Promise.all([
			resolver.resolve('dossiq', 'case', ['c1'], 'title'),
			resolver.resolve('dossiq', 'status', ['s1'], 'title'),
		])
		expect(store.fetchCollectionForOptions).toHaveBeenCalledTimes(2)
	})

	it('starts a new read for a call made after the first was sent', async () => {
		const store = makeStore(statuses)
		const resolver = createRefLabelResolver(() => store)
		const first = resolver.resolve('dossiq', 'status', ['s1'], 'title')
		await Promise.resolve()
		await Promise.resolve()
		const second = resolver.resolve('dossiq', 'status', ['s2'], 'title')
		expect(await first).toEqual({ s1: 'Open' })
		expect(await second).toEqual({ s2: 'Closed' })
		expect(store.fetchCollectionForOptions).toHaveBeenCalledTimes(2)
		expect(store.fetchCollectionForOptions.mock.calls[1][1]._ids).toBe('s2')
	})

	it('resolves every id of a failed shared read to null', async () => {
		const store = makeStore(statuses)
		store.fetchCollectionForOptions.mockRejectedValue(new Error('boom'))
		const resolver = createRefLabelResolver(() => store)
		const out = await Promise.all([
			resolver.resolve('dossiq', 'status', ['s1'], 'title'),
			resolver.resolve('dossiq', 'status', ['s2'], 'colour', { strict: true }),
		])
		expect(store.fetchCollectionForOptions).toHaveBeenCalledTimes(1)
		expect(out).toEqual([{ s1: null }, { s2: null }])
	})
})

describe('pickRefLabel', () => {
	it('prefers labelField, then title, name and @self.name, and reads nested paths', () => {
		expect(pickRefLabel({ title: 'T', name: 'N' }, 'title')).toBe('T')
		expect(pickRefLabel({ name: 'N' }, 'title')).toBe('N')
		expect(pickRefLabel({ '@self': { name: 'S' } }, 'title')).toBe('S')
		expect(pickRefLabel({ person: { displayName: 'Ada' } }, 'person.displayName')).toBe('Ada')
		expect(pickRefLabel({ title: { nl: 'Zaak' } }, 'title')).toBe('Zaak')
		expect(pickRefLabel({}, 'title')).toBeNull()
	})
})

describe('createRefLabelResolver strict field', () => {
	it('reads exactly the field, with no fallback to the title', async () => {
		const store = makeStore([{ id: 't1', title: 'Woo', colour: 'red' }, { id: 't2', title: 'Bezwaar' }])
		const resolver = createRefLabelResolver(() => store)
		const out = await resolver.resolve('dossiq', 'caseType', ['t1', 't2'], 'colour', { strict: true })
		expect(out).toEqual({ t1: 'red', t2: null })
		expect(store.fetchCollectionForOptions.mock.calls[0][1]._fields).toBe('colour')
	})

	it('caches a strict read apart from a label read of the same field', async () => {
		const store = makeStore([{ id: 't2', title: 'Bezwaar' }])
		const resolver = createRefLabelResolver(() => store)
		expect(await resolver.resolve('dossiq', 'caseType', ['t2'], 'colour', { strict: true })).toEqual({ t2: null })
		expect(await resolver.resolve('dossiq', 'caseType', ['t2'], 'colour')).toEqual({ t2: 'Bezwaar' })
	})
})

describe('createRefLabelResolver and rows the store already read', () => {
	/**
	 * @spec openspec/specs/store/spec.md
	 */
	it('reads a colour off a whole row an options read fetched, with no request', async () => {
		const store = makeStore([])
		const known = { s1: { id: 's1', name: 'Open', colour: 'blue' } }
		store.knownRow = jest.fn((id) => known[id] || null)
		const out = await createRefLabelResolver(() => store).resolve('dossiq', 'statusType', ['s1'], 'colour', { strict: true })
		expect(out).toEqual({ s1: 'blue' })
		expect(store.fetchCollectionForOptions).not.toHaveBeenCalled()
	})

	it('still asks for an id no remembered row holds', async () => {
		const store = makeStore([{ id: 's2', colour: 'red' }])
		store.knownRow = jest.fn((id) => (id === 's1' ? { id: 's1', name: 'Open', colour: 'blue' } : null))
		const out = await createRefLabelResolver(() => store).resolve('dossiq', 'statusType', ['s1', 's2'], 'colour', { strict: true })
		expect(store.fetchCollectionForOptions).toHaveBeenCalledTimes(1)
		expect(store.fetchCollectionForOptions.mock.calls[0][1]._ids).toBe('s2')
		expect(out).toEqual({ s1: 'blue', s2: 'red' })
	})

	/**
	 * @spec openspec/specs/store/spec.md#requirement-a-reference-lookup-reads-rows-the-store-already-fetched
	 */
	it('takes a remembered whole row without the field as the answer: empty, with no request', async () => {
		const store = makeStore([{ id: 's1', name: 'Open' }])
		store.knownRow = jest.fn((id) => (id === 's1' ? { id: 's1', name: 'Open' } : null))
		const resolver = createRefLabelResolver(() => store)
		expect(await resolver.resolve('dossiq', 'statusType', ['s1'], 'colour', { strict: true })).toEqual({ s1: null })
		expect(await resolver.resolve('dossiq', 'statusType', ['s1'], 'colour', { strict: true })).toEqual({ s1: null })
		expect(store.fetchCollectionForOptions).not.toHaveBeenCalled()
	})

	it('waits for an options read still running before it asks itself', async () => {
		const store = makeStore([])
		const known = {}
		store.knownRow = jest.fn((id) => known[id] || null)
		store.knownRowsSettled = jest.fn(() => Promise.resolve().then(() => {
			known.s1 = { id: 's1', name: 'Open', colour: 'blue' }
			return true
		}))
		const out = await createRefLabelResolver(() => store).resolve('dossiq', 'statusType', ['s1'], 'colour', { strict: true })
		expect(out).toEqual({ s1: 'blue' })
		expect(store.fetchCollectionForOptions).not.toHaveBeenCalled()
	})

	it('asks after the wait for what the settled reads did not bring', async () => {
		const store = makeStore([{ id: 's2', colour: 'red' }])
		store.knownRow = jest.fn(() => null)
		store.knownRowsSettled = jest.fn(() => Promise.resolve(true))
		const out = await createRefLabelResolver(() => store).resolve('dossiq', 'statusType', ['s2'], 'colour', { strict: true })
		expect(store.fetchCollectionForOptions).toHaveBeenCalledTimes(1)
		expect(out).toEqual({ s2: 'red' })
	})
})
