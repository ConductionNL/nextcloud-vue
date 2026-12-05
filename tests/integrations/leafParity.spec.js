/**
 * A leaf's JS registration must carry its server descriptor id (ADR-066,
 * OpenRegister change app-leaf-provider-registration): `registerIntegration()`
 * warns when the server announces leaves for the same app and none has that
 * id, and still registers.
 */
import { leafIdMismatch, readServerLeaves } from '../../src/integrations/leafParity.js'

const tab = { name: 'StubTab' }
const widget = { name: 'StubWidget' }
const LEAVES = [
	{ id: 'decidiq-decisions', label: 'Decisions', requiredApp: 'decidiq', kinds: ['render-surface'] },
	{ id: 'mail', label: 'Mail', requiredApp: 'mail', kinds: ['data-provider'] },
]

describe('readServerLeaves', () => {
	it('reads the leaves from the OpenRegister capability', () => {
		expect(readServerLeaves(() => ({ openregister: { integrations: { leaves: LEAVES } } }))).toBe(LEAVES)
	})

	it('answers null without the capability or when reading it fails', () => {
		expect(readServerLeaves(() => ({}))).toBeNull()
		expect(readServerLeaves(() => ({ openregister: { integrations: {} } }))).toBeNull()
		expect(readServerLeaves(() => {
			throw new Error('no caps')
		})).toBeNull()
	})
})

describe('leafIdMismatch', () => {
	it('accepts a registration whose id the server announces', () => {
		expect(leafIdMismatch({ id: 'decidiq-decisions', requiredApp: 'decidiq' }, LEAVES)).toBeNull()
	})

	it('names the server id when the app announces a leaf under another id', () => {
		const reason = leafIdMismatch({ id: 'decisions', requiredApp: 'decidiq' }, LEAVES)
		expect(reason).toContain("registerIntegration('decisions')")
		expect(reason).toContain("'decidiq-decisions'")
	})

	it('leaves a plain JS integration alone', () => {
		expect(leafIdMismatch({ id: 'calendar', requiredApp: 'calendar' }, LEAVES)).toBeNull()
		expect(leafIdMismatch({ id: 'notes' }, LEAVES)).toBeNull()
	})

	it('says nothing when the server leaves are unknown', () => {
		expect(leafIdMismatch({ id: 'decisions', requiredApp: 'decidiq' }, null)).toBeNull()
	})
})

describe('registerIntegration and the server leaves', () => {
	afterEach(() => {
		jest.resetModules()
		jest.restoreAllMocks()
	})

	/**
	 * The registry module with the capabilities the page carries.
	 *
	 * @param {object} caps The capabilities
	 * @return {object} The module
	 */
	function registryWith(caps) {
		let mod
		jest.isolateModules(() => {
			jest.doMock('@nextcloud/capabilities', () => ({ getCapabilities: () => caps }))
			mod = require('../../src/integrations/registry.js')
		})
		return mod
	}

	it('warns about a mismatched id and still registers', () => {
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		const { registerIntegration, installIntegrationRegistry, integrations } = registryWith({ openregister: { integrations: { leaves: LEAVES } } })
		const fakeWindow = {}
		installIntegrationRegistry(fakeWindow)

		registerIntegration({ id: 'decisions', label: 'Decisions', requiredApp: 'decidiq', tab, widget }, fakeWindow)

		expect(integrations.has('decisions')).toBe(true)
		expect(warn.mock.calls.some(([message]) => String(message).includes("'decidiq-decisions'"))).toBe(true)
	})

	it('stays quiet when the ids match', () => {
		const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
		const { registerIntegration, installIntegrationRegistry } = registryWith({ openregister: { integrations: { leaves: LEAVES } } })
		const fakeWindow = {}
		installIntegrationRegistry(fakeWindow)

		registerIntegration({ id: 'decidiq-decisions', label: 'Decisions', requiredApp: 'decidiq', tab, widget }, fakeWindow)

		expect(warn.mock.calls.some(([message]) => String(message).includes('registerIntegration('))).toBe(false)
	})
})
