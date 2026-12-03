/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Which segment is pressed: the route's, else the default, else the first.
 *
 * @spec openspec/changes/index-page-segment-switch/specs/index-page/spec.md#requirement-an-index-page-can-narrow-its-list-with-a-segment-switch-beside-the-quick-filters
 */
import { resolveSegmentIndex, segmentEntriesOf } from '../../src/components/CnIndexPage/segmentFilters.js'

const segments = [{ label: 'Mine', filter: { assignee: '@me' } }, { label: 'Team', filter: {}, default: true }, { label: 'All' }]

describe('segment index', () => {
	it('is null without entries', () => {
		expect(resolveSegmentIndex(null, '1')).toBeNull()
		expect(resolveSegmentIndex([], undefined)).toBeNull()
		expect(segmentEntriesOf([{ filter: {} }, null, 'x'])).toEqual([])
	})

	it('takes the route, then the default, then the first', () => {
		expect(resolveSegmentIndex(segments, '2')).toBe(2)
		expect(resolveSegmentIndex(segments, ['0'])).toBe(0)
		expect(resolveSegmentIndex(segments, '9')).toBe(1)
		expect(resolveSegmentIndex(segments, 'x')).toBe(1)
		expect(resolveSegmentIndex(segments, undefined)).toBe(1)
		expect(resolveSegmentIndex([{ label: 'A' }, { label: 'B' }], '')).toBe(0)
	})
})

describe('segmentFilters in the manifest', () => {
	const Ajv = require('ajv')
	const schema = require('../../src/schemas/app-manifest-v2.schema.json')
	const { applySavedViewOverrides, savedViewOverrides } = require('../../src/utils/savedViewOverrides.js')

	it('validates on a page and in a saved view', () => {
		const config = schema.$defs.page.properties.config
		const validate = new Ajv({ allErrors: true, strict: false }).compile({ ...config.properties.segmentFilters, $defs: schema.$defs })
		expect(validate([{ label: 'Mine', filter: { assignee: '@me' }, default: true }])).toBe(true)
		expect(validate([{ filter: {} }])).toBe(false)
		const overrides = config.properties.defaultSavedViews.items.properties.overrides
		const validateOverrides = new Ajv({ allErrors: true, strict: false }).compile({ ...overrides, $defs: schema.$defs })
		expect(validateOverrides({ segmentFilters: [{ label: 'Mine' }], segmentFiltersLabel: 'Whose' })).toBe(true)
	})

	it('a saved view can bring its own switch', () => {
		const overrides = savedViewOverrides({ overrides: { segmentFilters: [{ label: 'Mine' }], segmentFiltersLabel: 'Whose' } })
		expect(applySavedViewOverrides({}, overrides)).toEqual({ segmentFilters: [{ label: 'Mine' }], segmentFiltersLabel: 'Whose' })
	})
})
