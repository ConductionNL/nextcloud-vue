/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Features and roadmap links (dossiq batch 18): "Build on this app" goes to
 * buildiq and is left out when buildiq is not enabled (dossiq#6036); "AI
 * skills" is left out without a URL (#6037); the Actions menu entries carry
 * icons (#6038).
 */
jest.mock('../../src/utils/roadmapIssues.js', () => ({
	...jest.requireActual('../../src/utils/roadmapIssues.js'),
	fetchRoadmapIssues: jest.fn(() => Promise.resolve({ items: [], degraded: null })),
}))
jest.mock('@nextcloud/router', () => ({ __esModule: true, generateUrl: (p) => `/index.php${p}`, generateOcsUrl: (p) => `/ocs/${p}` }))

const { mount } = require('@vue/test-utils')
const CnFeaturesAndRoadmapView = require('../../src/components/CnFeaturesAndRoadmapView/CnFeaturesAndRoadmapView.vue').default
const CnFeaturesAndRoadmapSidebar = require('../../src/components/CnFeaturesAndRoadmapSidebar/CnFeaturesAndRoadmapSidebar.vue').default
const CnFeaturesBoard = require('../../src/components/CnFeaturesBoard/CnFeaturesBoard.vue').default

const openbuilt = (ctx) => CnFeaturesAndRoadmapView.computed.resolvedOpenbuiltUrl.call({ openbuiltUrl: '', ...ctx })

describe('build link (#6036)', () => {
	afterEach(() => {
		delete window.OC
	})

	it('points at buildiq when it is enabled', () => {
		window.OC = { appswebroots: { buildiq: '/apps/buildiq', files: '/apps/files' } }
		expect(openbuilt()).toBe('/index.php/apps/buildiq')
	})

	it('is empty when buildiq is not enabled', () => {
		window.OC = { appswebroots: { files: '/apps/files' } }
		expect(openbuilt()).toBe('')
	})

	it('keeps a host URL whatever is installed', () => {
		window.OC = { appswebroots: {} }
		expect(openbuilt({ openbuiltUrl: '/apps/mybuilder' })).toBe('/apps/mybuilder')
	})
})

describe('AI skills link (#6037)', () => {
	it('is empty by default and the host URL otherwise', () => {
		expect(CnFeaturesAndRoadmapView.computed.resolvedLlmSkillsUrl.call({ llmSkillsUrl: '' })).toBe('')
		expect(CnFeaturesAndRoadmapView.computed.resolvedLlmSkillsUrl.call({ llmSkillsUrl: 'https://x/skills' })).toBe('https://x/skills')
	})

	it('the sidebar leaves out the build and AI sections without their URLs', () => {
		const wrapper = mount(CnFeaturesAndRoadmapSidebar, { stubs: { ArrowRight: true, OpenInNew: true }, propsData: { openbuiltUrl: '', llmSkillsUrl: '' } })
		expect(wrapper.findAll('.cn-features-and-roadmap-sidebar__section')).toHaveLength(2)
	})
})

describe('Actions menu icons (#6038)', () => {
	it('every link in the menu names an icon', () => {
		const links = CnFeaturesBoard.computed.menuLinks.call({ suggestUrl: '/s', suggestButton: false, openbuiltUrl: '/b', llmSkillsUrl: '/l' })
		expect(links.map((l) => l.key)).toEqual(['suggest', 'openbuilt', 'llm'])
		expect(links.every((l) => l.icon && typeof l.icon === 'object')).toBe(true)
	})

	it('draws the icons and the Support icon in the menu', () => {
		const wrapper = mount(CnFeaturesBoard, {
			propsData: { features: [], categories: {}, next: 0, tabs: false, openbuiltUrl: '/b' },
			stubs: {
				CnBuildiqEditButton: true,
				CnRoadmapTab: true,
				NcActions: { template: '<div data-testid="cn-features-board-actions"><slot /></div>' },
				NcActionLink: { template: '<a><slot name="icon" /><slot /></a>' },
				NcActionButton: { template: '<button><slot name="icon" /><slot /></button>' },
				NcButton: true,
				NcNoteCard: true,
			},
		})
		const menu = wrapper.find('[data-testid="cn-features-board-actions"]')
		expect(menu.findComponent({ name: 'HammerWrenchIcon' }).exists()).toBe(true)
		expect(menu.findComponent({ name: 'HeartOutlineIcon' }).exists()).toBe(true)
	})
})
