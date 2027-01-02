/**
 * Tests for CnExampleSetStep — the body of CnSetupWizard's `example-sets` step.
 */

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), post: jest.fn() },
}))
jest.mock('@nextcloud/router', () => ({
	generateUrl: jest.fn((path) => `/index.php${path}`),
}))

const axios = require('@nextcloud/axios').default
const { shallowMount, flushPromises } = require('@vue/test-utils')
const CnExampleSetStep = require('../../src/components/CnSetupWizard/CnExampleSetStep.vue').default
const CnSetupWizard = require('../../src/components/CnSetupWizard/CnSetupWizard.vue').default

const SETS = [
	{ id: 'demo', name: 'Demo', description: 'A small municipality', counts: { cases: 12 }, createsUsers: true, loaded: false },
	{ id: 'big', name: 'Big', loaded: true },
]

async function mountStep(step = { id: 'examples', type: 'example-sets', removeAction: 'remove-example-set' }) {
	axios.get.mockResolvedValue({ data: { exampleSets: SETS } })
	const wrapper = shallowMount(CnExampleSetStep, { propsData: { appId: 'decidiq', step } })
	await flushPromises()
	return wrapper
}

describe('CnExampleSetStep', () => {
	beforeEach(() => {
		axios.get.mockReset()
		axios.post.mockReset()
	})

	it('lists the sets from the setup status', async () => {
		const wrapper = await mountStep()
		expect(axios.get).toHaveBeenCalledWith('/index.php/apps/decidiq/api/setup/status')
		expect(wrapper.findAll('[data-testid="cn-example-set"]')).toHaveLength(2)
		expect(wrapper.find('[data-testid="cn-example-set-users"]').exists()).toBe(true)
		expect(wrapper.findAll('[data-testid="cn-example-set-loaded"]')).toHaveLength(1)
		expect(wrapper.vm.countText(SETS[0].counts)).toBe('12 cases')
	})

	it('says so when the app has no example sets (older contract)', async () => {
		axios.get.mockResolvedValue({ data: { steps: [] } })
		const wrapper = shallowMount(CnExampleSetStep, { propsData: { appId: 'x', step: { id: 'e', type: 'example-sets' } } })
		await flushPromises()
		expect(wrapper.find('[data-testid="cn-example-sets-empty"]').exists()).toBe(true)
	})

	it('offers no run options unless the step asks for them', async () => {
		const wrapper = await mountStep()
		expect(wrapper.find('[data-testid="cn-example-sets-options"]').exists()).toBe(false)
		expect(wrapper.vm.runOptions()).toEqual({})
	})

	it('sends the password, daily and hardening with the load but not with the dry run', async () => {
		const wrapper = await mountStep({ id: 'examples', type: 'example-sets', runOptions: true })
		expect(wrapper.find('[data-testid="cn-example-sets-options"]').exists()).toBe(true)
		wrapper.vm.toggle('demo', true)
		wrapper.vm.runPassword = 'demo-2026'
		wrapper.vm.runDaily = true
		wrapper.vm.runHardening = true
		axios.post.mockResolvedValue({ data: { success: true } })
		await wrapper.vm.check()
		expect(axios.post).toHaveBeenLastCalledWith('/index.php/apps/decidiq/api/setup/action/load-example-set', { sets: ['demo'], dryRun: true })
		await wrapper.vm.load()
		expect(axios.post).toHaveBeenLastCalledWith('/index.php/apps/decidiq/api/setup/action/load-example-set', { sets: ['demo'], password: 'demo-2026', daily: true, hardening: true })
	})

	it('leaves the password out when none is typed', async () => {
		const wrapper = await mountStep({ id: 'examples', type: 'example-sets', runOptions: true })
		wrapper.vm.toggle('demo', true)
		axios.post.mockResolvedValue({ data: { success: true } })
		await wrapper.vm.load()
		expect(axios.post).toHaveBeenLastCalledWith('/index.php/apps/decidiq/api/setup/action/load-example-set', { sets: ['demo'], daily: false, hardening: false })
	})

	it('checks with a dry run before anything is written', async () => {
		const wrapper = await mountStep()
		wrapper.vm.toggle('demo', true)
		axios.post.mockResolvedValue({ data: { success: true, preview: ['12 cases'] } })
		await wrapper.vm.check()
		expect(axios.post).toHaveBeenCalledWith('/index.php/apps/decidiq/api/setup/action/load-example-set', { sets: ['demo'], dryRun: true })
		expect(wrapper.vm.previewLines).toEqual(['12 cases'])
		expect(wrapper.vm.result).toBeNull()
	})

	it('loads, lists what was not written and shows generated passwords once', async () => {
		const wrapper = await mountStep()
		wrapper.vm.toggle('demo', true)
		axios.post.mockResolvedValue({ data: { success: true, message: 'Loaded', notWritten: ['case 7: bad date'], users: [{ username: 'anna', password: 'x1' }] } })
		await wrapper.vm.load()
		await wrapper.vm.$nextTick()
		expect(axios.post).toHaveBeenCalledWith('/index.php/apps/decidiq/api/setup/action/load-example-set', { sets: ['demo'] })
		expect(wrapper.vm.result.notWritten).toEqual(['case 7: bad date'])
		expect(wrapper.find('[data-testid="cn-example-sets-users"]').text()).toContain('anna')
		expect(wrapper.vm.sets.find((s) => s.id === 'demo').loaded).toBe(true)
		const event = wrapper.emitted('loaded')[0][0]
		expect(event).toEqual({ sets: ['demo'], success: true, message: 'Loaded', notWritten: ['case 7: bad date'] })
		expect(JSON.stringify(event)).not.toContain('x1')
	})

	it('polls the runAction after a queued load and shows the new users once the run ends', async () => {
		const wrapper = await mountStep({ id: 'examples', type: 'example-sets', runAction: 'example-set-run' })
		wrapper.vm.pollInterval = 0
		wrapper.vm.toggle('demo', true)
		axios.post
			.mockResolvedValueOnce({ data: { success: true, message: 'queued', runs: { demo: { state: 'queued' } } } })
			.mockResolvedValueOnce({ data: { success: true, run: { state: 'running' }, users: [] } })
			.mockResolvedValueOnce({ data: { success: true, run: { state: 'done' }, users: [{ username: 'ann', password: 'pw-1' }] } })
		await wrapper.vm.load()
		expect(axios.post).toHaveBeenNthCalledWith(2, '/index.php/apps/decidiq/api/setup/action/example-set-run', { set: 'demo' })
		expect(axios.post).toHaveBeenCalledTimes(3)
		expect(wrapper.vm.result.success).toBe(true)
		expect(wrapper.vm.result.users).toEqual([{ username: 'ann', password: 'pw-1' }])
	})

	it('reports a failed background run', async () => {
		const wrapper = await mountStep({ id: 'examples', type: 'example-sets', runAction: 'example-set-run' })
		wrapper.vm.pollInterval = 0
		wrapper.vm.toggle('demo', true)
		axios.post
			.mockResolvedValueOnce({ data: { success: true, runs: { demo: { state: 'queued' } } } })
			.mockResolvedValueOnce({ data: { success: true, run: { state: 'failed' } } })
		await wrapper.vm.load()
		expect(wrapper.vm.result.success).toBe(false)
		expect(wrapper.vm.result.message).toContain('demo')
	})

	it('does not poll without a runAction', async () => {
		const wrapper = await mountStep()
		wrapper.vm.toggle('demo', true)
		axios.post.mockResolvedValue({ data: { success: true, runs: { demo: { state: 'queued' } } } })
		await wrapper.vm.load()
		expect(axios.post).toHaveBeenCalledTimes(1)
	})

	it('removes a loaded set through the removeAction', async () => {
		const wrapper = await mountStep()
		axios.post.mockResolvedValue({ data: { success: true } })
		await wrapper.vm.remove(SETS[1])
		expect(axios.post).toHaveBeenCalledWith('/index.php/apps/decidiq/api/setup/action/remove-example-set', { sets: ['big'] })
		expect(wrapper.vm.sets.find((s) => s.id === 'big').loaded).toBe(false)
	})

	it('marks the wizard step done after a successful load', () => {
		const steps = [{ id: 'examples', type: 'example-sets' }]
		const wizard = shallowMount(CnSetupWizard, { propsData: { appId: 'decidiq', steps } })
		wizard.vm.onExampleSetsLoaded(steps[0], { sets: ['demo'], success: true, message: 'ok', notWritten: [] })
		expect(wizard.vm.isStepDone('examples')).toBe(true)
		expect(wizard.emitted('action-result')[0][0]).toMatchObject({ stepId: 'examples', action: 'load-example-set', success: true })
	})
})
