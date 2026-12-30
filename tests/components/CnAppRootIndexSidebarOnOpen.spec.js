/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnAppRoot mounts the hoisted index sidebar the first time it opens and keeps
 * it mounted after: a closed panel was built, hidden, on every index page.
 */
jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() } }))

const fs = require('fs')
const path = require('path')
const CnAppRoot = require('../../src/components/CnAppRoot/CnAppRoot.vue').default

const SOURCE = fs.readFileSync(path.join(__dirname, '../../src/components/CnAppRoot/CnAppRoot.vue'), 'utf8')

/**
 * A context carrying the hoisted sidebar holder, with the computeds evaluated on it.
 *
 * @param {object|null} config The published sidebar config.
 * @param {boolean} opened Whether the sidebar has been open before.
 * @return {object} The context.
 */
function ctxOf(config, opened = false) {
	const ctx = { cnIndexSidebarConfig: { value: config }, indexSidebarOpened: opened }
	Object.defineProperty(ctx, 'indexSidebarOpenNow', { get: () => CnAppRoot.computed.indexSidebarOpenNow.call(ctx) })
	return ctx
}

describe('CnAppRoot hoisted index sidebar', () => {
	it('is not mounted while closed and never opened', () => {
		expect(CnAppRoot.computed.mountsIndexSidebar.call(ctxOf({ props: { open: false } }))).toBe(false)
	})

	it('mounts when it opens', () => {
		expect(CnAppRoot.computed.mountsIndexSidebar.call(ctxOf({ props: { open: true } }))).toBe(true)
	})

	it('stays mounted once it has been open', () => {
		const ctx = ctxOf({ props: { open: true } })
		CnAppRoot.watch.indexSidebarOpenNow.call(ctx, true)
		expect(ctx.indexSidebarOpened).toBe(true)
		ctx.cnIndexSidebarConfig.value.props.open = false
		expect(CnAppRoot.computed.mountsIndexSidebar.call(ctx)).toBe(true)
	})

	it('is not mounted without a published config', () => {
		expect(CnAppRoot.computed.mountsIndexSidebar.call(ctxOf(null, true))).toBe(false)
	})

	it('gates the hoisted component on mountsIndexSidebar', () => {
		expect(SOURCE).toMatch(/:is="cnIndexSidebarConfig\.value\.component"\s+v-if="mountsIndexSidebar"/)
	})
})
