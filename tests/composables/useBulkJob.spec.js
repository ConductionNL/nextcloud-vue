/**
 * Tests for useBulkJob: OpenRegister's bulk action job from the library side.
 *
 * @spec openspec/changes/index-bulk-edit-and-transitions/specs/index-page/spec.md#requirement-a-bulk-act-is-previewed-and-committed-as-one-openregister-job
 */

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	generateUrl: jest.fn((path) => path),
}))

import axios from '@nextcloud/axios'
import {
	BULK_ACTION_IDS,
	BulkJobRefusal,
	querySelectionOf,
	resetBulkActionCache,
	useBulkJob,
} from '../../src/composables/useBulkJob.js'

const previewed = { id: 7, state: 'previewed', total: 3, processed: 0, counts: { applied: 2, skipped: 1, refused: 0, failed: 0 } }

beforeEach(() => {
	jest.clearAllMocks()
	resetBulkActionCache()
})

describe('actions()', () => {
	it('reads /api/bulk-actions once per session', async () => {
		axios.get.mockResolvedValue({ data: { results: [{ id: BULK_ACTION_IDS.setField }], ceiling: 1000 } })
		const a = useBulkJob()
		const b = useBulkJob()
		expect((await a.actions()).ceiling).toBe(1000)
		expect([...(await b.actionIds())]).toEqual([BULK_ACTION_IDS.setField])
		expect(axios.get).toHaveBeenCalledTimes(1)
		expect(axios.get).toHaveBeenCalledWith('/apps/openregister/api/bulk-actions')
	})

	it('offers nothing when the instance has no bulk jobs, and asks again later', async () => {
		axios.get.mockRejectedValueOnce(new Error('404'))
		expect((await useBulkJob().actionIds()).size).toBe(0)
		axios.get.mockResolvedValueOnce({ data: { results: [{ id: BULK_ACTION_IDS.transition }] } })
		expect((await useBulkJob().actionIds()).has(BULK_ACTION_IDS.transition)).toBe(true)
	})
})

describe('preview() and commit()', () => {
	it('posts the job and keeps the envelope', async () => {
		axios.post.mockResolvedValue({ data: previewed })
		const job = useBulkJob()
		const envelope = await job.preview({
			action: BULK_ACTION_IDS.setField,
			parameters: { properties: { theme: 'wonen' } },
			selection: { ids: ['a', 'b', 'c'] },
			register: 3,
			schema: 12,
		})
		expect(envelope).toBe(previewed)
		expect(axios.post).toHaveBeenCalledWith('/apps/openregister/api/bulk-jobs', {
			action: BULK_ACTION_IDS.setField,
			parameters: { properties: { theme: 'wonen' } },
			selection: { ids: ['a', 'b', 'c'] },
			register: 3,
			schema: 12,
		})
		expect(job.current()).toBe(previewed)
	})

	it('refuses a commit before a preview, without a request', async () => {
		const job = useBulkJob()
		await expect(job.commit()).rejects.toThrow('Preview the bulk job before you commit it.')
		expect(axios.post).not.toHaveBeenCalled()
	})

	it('commits the previewed job by id', async () => {
		axios.post
			.mockResolvedValueOnce({ data: previewed })
			.mockResolvedValueOnce({ data: { ...previewed, state: 'running' } })
		const job = useBulkJob()
		await job.preview({ action: BULK_ACTION_IDS.transition, parameters: { action: 'publish' }, selection: { ids: ['a'] }, register: 1, schema: 2 })
		const running = await job.commit()
		expect(axios.post).toHaveBeenLastCalledWith('/apps/openregister/api/bulk-jobs/7/commit', {})
		expect(running.state).toBe('running')
	})

	it('turns a 422 into a refusal carrying the ceiling', async () => {
		axios.post.mockRejectedValue({
			message: 'Request failed',
			response: { status: 422, data: { error: 'This instance allows at most 1000 objects in one bulk job, and this selection holds 4000.', reason: 'ceiling', details: { ceiling: 1000, count: 4000 } } },
		})
		const job = useBulkJob()
		const err = await job.preview({ action: BULK_ACTION_IDS.setField, parameters: { properties: { a: 1 } }, selection: { query: {} }, register: 1, schema: 2 }).catch((e) => e)
		expect(err).toBeInstanceOf(BulkJobRefusal)
		expect(err.reason).toBe('ceiling')
		expect(err.details).toEqual({ ceiling: 1000, count: 4000 })
		expect(job.current()).toBeNull()
	})

	it('cancel() posts to the job', async () => {
		axios.post
			.mockResolvedValueOnce({ data: previewed })
			.mockResolvedValueOnce({ data: { ...previewed, state: 'cancelled' } })
		const job = useBulkJob()
		await job.preview({ action: BULK_ACTION_IDS.setField, parameters: { properties: { a: 1 } }, selection: { ids: ['a'] }, register: 1, schema: 2 })
		expect((await job.cancel()).state).toBe('cancelled')
		expect(axios.post).toHaveBeenLastCalledWith('/apps/openregister/api/bulk-jobs/7/cancel', {})
	})
})

describe('poll() and members()', () => {
	it('reads the job until it stops running', async () => {
		axios.post
			.mockResolvedValueOnce({ data: previewed })
			.mockResolvedValueOnce({ data: { ...previewed, state: 'running' } })
		axios.get
			.mockResolvedValueOnce({ data: { ...previewed, state: 'running', processed: 1 } })
			.mockResolvedValueOnce({ data: { ...previewed, state: 'completed', processed: 3 } })
		const job = useBulkJob()
		await job.preview({ action: BULK_ACTION_IDS.setField, parameters: { properties: { a: 1 } }, selection: { ids: ['a'] }, register: 1, schema: 2 })
		await job.commit()
		const seen = []
		const done = await job.poll({ intervalMs: 0, onProgress: (e) => seen.push(e.processed) })
		expect(done.state).toBe('completed')
		expect(seen).toEqual([1, 3])
		expect(axios.get).toHaveBeenCalledWith('/apps/openregister/api/bulk-jobs/7')
	})

	it('reads the rows of one outcome', async () => {
		axios.post.mockResolvedValueOnce({ data: previewed })
		axios.get.mockResolvedValueOnce({ data: { results: [{ objectUuid: 'c', outcome: 'skipped', reason: 'already published' }], total: 3 } })
		const job = useBulkJob()
		await job.preview({ action: BULK_ACTION_IDS.transition, parameters: { action: 'publish' }, selection: { ids: ['a', 'b', 'c'] }, register: 1, schema: 2 })
		const rows = await job.members({ outcome: 'skipped' })
		expect(rows.results[0].reason).toBe('already published')
		expect(axios.get).toHaveBeenCalledWith('/apps/openregister/api/bulk-jobs/7/members', { params: { limit: 100, offset: 0, outcome: 'skipped' } })
	})
})

describe('querySelectionOf()', () => {
	it('keeps filters, search and sort and drops paging', () => {
		expect(querySelectionOf({ _limit: 25, _page: 3, _search: 'park', _order: { title: 'asc' }, theme: 'wonen' }))
			.toEqual({ _search: 'park', _order: { title: 'asc' }, theme: 'wonen' })
	})
})
