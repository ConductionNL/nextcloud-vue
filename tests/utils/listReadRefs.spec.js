/**
 * A table's list read carries the objects its reference cells point to.
 *
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2027 Conduction B.V.
 *
 * @spec openspec/changes/object-table-refs-in-list-read/specs/object-table-refs-in-list-read/spec.md
 */

import { refColumnsOf, refExtendParams, takeRefObjects, withRefExtends } from '../../src/utils/listReadRefs.js'

const LEARNER = { key: 'learner', widget: 'fkResolve', widgetProps: { register: 'learniq', schema: 'learner-profile', labelField: 'name' } }
const COURSE = { key: 'course', widget: 'fkResolve', widgetProps: { register: 'learniq', schema: 'course' } }

/**
 * A store with the two registry methods resolveObjectOpType uses and a writable cache.
 *
 * @return {object} The store.
 */
function store() {
	return {
		objects: {},
		objectTypeRegistry: {},
		registerObjectType(slug, schema, register) {
			this.objectTypeRegistry[slug] = { schema, register }
		},
	}
}

describe('listReadRefs', () => {
	it('asks one named extend per reference column and none for other columns', () => {
		const columns = [LEARNER, COURSE, { key: 'title' }, { key: 'owner.name', widget: 'fkResolve', widgetProps: { register: 'r', schema: 's' } }, LEARNER]

		expect(refColumnsOf(columns).map((c) => c.key)).toEqual(['learner', 'course'])
		expect(refExtendParams(columns)).toEqual({
			'_extend[_ref_learner]': 'learner',
			'_extend[_ref_course]': 'course',
		})
		expect(refExtendParams([{ key: 'title' }])).toEqual({})
		expect(refExtendParams(null)).toEqual({})
	})

	it('puts the objects the list read carried into the cache the cells read, and restores the rows', () => {
		const s = store()
		const rows = [
			{ id: 'e-1', learner: 'u-1', course: 'c-1', _ref_learner: { id: 'u-1', name: 'Anna' }, _ref_course: { '@self': { id: 'c-1' }, title: 'Safety' } },
			{ id: 'e-2', learner: 'u-2', course: 'c-1', _ref_learner: { uuid: 'u-2', name: 'Bram' }, _ref_course: { '@self': { id: 'c-1' }, title: 'Safety' } },
		]

		const count = takeRefObjects(rows, [LEARNER, COURSE], s)

		expect(count).toBe(3)
		expect(rows).toEqual([
			{ id: 'e-1', learner: 'u-1', course: 'c-1' },
			{ id: 'e-2', learner: 'u-2', course: 'c-1' },
		])
		expect(s.objects['learniq/learner-profile']['u-1'].name).toBe('Anna')
		expect(s.objects['learniq/learner-profile']['u-2'].name).toBe('Bram')
		expect(s.objects['learniq/course']['c-1'].title).toBe('Safety')
	})

	it('leaves a reference the list read did not answer out of the cache, so the cell keeps its batched read', () => {
		const s = store()
		s.objects = { 'learniq/learner-profile': { 'u-9': { id: 'u-9', name: 'Kept' } } }
		const rows = [
			{ id: 'e-1', learner: 'u-1', _ref_learner: 'u-1' },
			{ id: 'e-2', learner: 'u-2' },
		]

		expect(takeRefObjects(rows, [LEARNER], s)).toBe(0)
		expect(rows).toEqual([{ id: 'e-1', learner: 'u-1' }, { id: 'e-2', learner: 'u-2' }])
		expect(s.objects['learniq/learner-profile']).toEqual({ 'u-9': { id: 'u-9', name: 'Kept' } })
	})

	it('caches every object of a list reference', () => {
		const s = store()
		const multi = { key: 'teachers', widget: 'fkResolve', widgetProps: { register: 'learniq', schema: 'teacher' } }
		const rows = [{ id: 'c-1', teachers: ['t-1', 't-2'], _ref_teachers: [{ id: 't-1' }, null, { id: 't-2' }] }]

		expect(takeRefObjects(rows, [multi], s)).toBe(2)
		expect(Object.keys(s.objects['learniq/teacher']).sort()).toEqual(['t-1', 't-2'])
		expect(rows[0]).toEqual({ id: 'c-1', teachers: ['t-1', 't-2'] })
	})

	it('still restores the rows without a store', () => {
		const rows = [{ id: 'e-1', learner: 'u-1', _ref_learner: { id: 'u-1' } }]

		expect(takeRefObjects(rows, [LEARNER], null)).toBe(0)
		expect(rows).toEqual([{ id: 'e-1', learner: 'u-1' }])
	})

	it('adds the named extends to the read\'s own parameters and keeps a string extend', () => {
		const params = { _limit: 7, _extend: 'calculations, owner' }

		expect(withRefExtends(params, [LEARNER])).toEqual({
			_limit: 7,
			_extend: ['calculations', 'owner'],
			'_extend[_ref_learner]': 'learner',
		})
		expect(params._extend).toBe('calculations, owner')
		expect(withRefExtends(params, [{ key: 'title' }])).toBe(params)
		expect(withRefExtends(undefined, [LEARNER])).toEqual({ '_extend[_ref_learner]': 'learner' })
	})
})
