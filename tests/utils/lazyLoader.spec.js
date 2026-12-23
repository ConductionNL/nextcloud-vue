/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

describe('lazyLoader markers', () => {
	afterEach(() => {
		jest.dontMock('vue')
		jest.resetModules()
	})

	it('registering every built-in and leaf integration evaluates no Vue', () => {
		jest.isolateModules(() => {
			jest.doMock('vue', () => {
				throw new Error('vue was evaluated')
			})
			const { registerBuiltinIntegrations } = require('../../src/integrations/builtin/index.js')
			const { registerLeafIntegrations } = require('../../src/integrations/builtin/leaves.js')
			const { createIntegrationRegistry } = require('../../src/integrations/registry.js')
			const { isLazyLoader } = require('../../src/utils/lazyLoader.js')
			const registry = createIntegrationRegistry()
			expect(registerBuiltinIntegrations(registry).length).toBeGreaterThan(20)
			registerLeafIntegrations(registry)
			const notes = registry.get('notes')
			// No materializer in this graph: the entry keeps the plain marker.
			expect(isLazyLoader(notes.tab)).toBe(true)
			expect(isLazyLoader(notes.widget)).toBe(true)
		})
	})

	it('a bundle with lazyComponent reads the same wrapper as before, once per marker', () => {
		jest.isolateModules(() => {
			require('../../src/utils/lazyComponent.js')
			const { notesIntegration } = require('../../src/integrations/builtin/notes.js')
			const { isLazyLoader } = require('../../src/utils/lazyLoader.js')
			const widget = notesIntegration.widget
			expect(isLazyLoader(widget)).toBe(false)
			expect(widget.name).toBe('LazyCnNotesCardAdapter')
			expect(widget.__cnLazy).toBeDefined()
			expect(notesIntegration.widget).toBe(widget)
			expect({ ...notesIntegration }.widget).toBe(widget)
		})
	})

	it('materializeLazyLoader passes non-markers through and keeps a marker while no materializer is set', () => {
		jest.isolateModules(() => {
			const { lazyLoader, materializeLazyLoader, setLazyMaterializer, withLazyComponents } = require('../../src/utils/lazyLoader.js')
			const plain = { name: 'Plain' }
			expect(materializeLazyLoader(plain)).toBe(plain)
			expect(materializeLazyLoader(null)).toBe(null)
			const marker = lazyLoader(() => Promise.resolve(plain), 'Plain')
			expect(Object.isFrozen(marker)).toBe(true)
			expect(materializeLazyLoader(marker)).toBe(marker)
			const made = []
			setLazyMaterializer((loader, name) => {
				const component = { name: `Lazy${name}`, loader }
				made.push(component)
				return component
			})
			const descriptor = withLazyComponents({ id: 'x', tab: marker, widget: plain, mount: null })
			expect(descriptor.tab.name).toBe('LazyPlain')
			expect(descriptor.tab).toBe(descriptor.tab)
			expect(made).toHaveLength(1)
			expect(descriptor.widget).toBe(plain)
			expect(Object.keys(descriptor)).toEqual(['id', 'tab', 'widget', 'mount'])
		})
	})
})
