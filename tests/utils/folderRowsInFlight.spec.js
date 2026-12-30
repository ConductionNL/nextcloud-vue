import { folderRowsInFlight, shareFolderRows } from '../../src/utils/folderRowsInFlight.js'

function deferred() {
	let resolve
	let reject
	const promise = new Promise((res, rej) => {
		resolve = res
		reject = rej
	})
	return { promise, resolve, reject }
}

describe('folderRowsInFlight', () => {
	it('answers undefined when no read is out', () => {
		expect(folderRowsInFlight('reg-none', 'schema')).toBeUndefined()
	})

	it('hands the rows of a running read to a second reader', async () => {
		const read = deferred()
		shareFolderRows('reg-a', 'caseType', read.promise)
		const taken = folderRowsInFlight('reg-a', 'caseType')
		expect(taken).toBeDefined()
		read.resolve([{ id: 'a' }])
		await expect(taken).resolves.toEqual([{ id: 'a' }])
	})

	it('keeps nothing once the read settled', async () => {
		const read = deferred()
		shareFolderRows('reg-b', 'caseType', read.promise)
		read.resolve([{ id: 'b' }])
		await read.promise
		await Promise.resolve()
		await Promise.resolve()
		expect(folderRowsInFlight('reg-b', 'caseType')).toBeUndefined()
	})

	it('gives null for a failed read and then forgets it', async () => {
		const read = deferred()
		shareFolderRows('reg-c', 'caseType', read.promise)
		const taken = folderRowsInFlight('reg-c', 'caseType')
		read.reject(new Error('down'))
		await expect(taken).resolves.toBeNull()
		expect(folderRowsInFlight('reg-c', 'caseType')).toBeUndefined()
	})

	it('gives null for an answer that is not a list', async () => {
		shareFolderRows('reg-d', 'caseType', Promise.resolve({ results: [] }))
		await expect(folderRowsInFlight('reg-d', 'caseType')).resolves.toBeNull()
	})

	it('keeps the first read when a second one is recorded for the same list', async () => {
		const first = deferred()
		shareFolderRows('reg-e', 'caseType', first.promise)
		shareFolderRows('reg-e', 'caseType', Promise.resolve([{ id: 'second' }]))
		const taken = folderRowsInFlight('reg-e', 'caseType')
		first.resolve([{ id: 'first' }])
		await expect(taken).resolves.toEqual([{ id: 'first' }])
	})

	it('hands each reader its own copy of the rows', async () => {
		shareFolderRows('reg-f', 'caseType', Promise.resolve([{ id: 'f' }]))
		const one = folderRowsInFlight('reg-f', 'caseType')
		const two = folderRowsInFlight('reg-f', 'caseType')
		const [a, b] = await Promise.all([one, two])
		a.push({ id: 'extra' })
		expect(b).toEqual([{ id: 'f' }])
	})

	it('ignores something that is not a promise', () => {
		shareFolderRows('reg-g', 'caseType', [{ id: 'g' }])
		expect(folderRowsInFlight('reg-g', 'caseType')).toBeUndefined()
	})
})
