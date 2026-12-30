/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * The Configuration store pane: the person picks which GitHub credential the
 * federated store uses (stored as a user preference the engine reads), sees
 * this instance's signing key, and browses what others published by type.
 *
 * @spec openspec/changes/federated-config-sharing/specs/federated-config-sharing/spec.md
 */

jest.mock('@nextcloud/l10n', () => ({
	translate: (app, text) => String(text),
	getLanguage: () => 'nl',
}))

jest.mock('@nextcloud/router', () => ({ generateUrl: (url) => url }))

jest.mock('@nextcloud/axios', () => ({
	__esModule: true,
	default: { get: jest.fn(), put: jest.fn(), post: jest.fn() },
}))

const fs = require('fs')
const path = require('path')
const axios = require('@nextcloud/axios').default
const { flushPromises, mount } = require('@vue/test-utils')
const CnConfigurationStore = require('../../src/components/CnConfigurationStore/CnConfigurationStore.vue').default
const nl = require('../../l10n/nl.json').translations

const STUBS = {
	NcAppSettingsSection: { props: ['name'], template: '<section><h2>{{ name }}</h2><slot /></section>' },
	NcButton: { emits: ['click'], template: '<button @click="$emit(\'click\')"><slot /></button>' },
	NcLoadingIcon: true,
	NcCheckboxRadioSwitch: {
		props: ['modelValue'],
		emits: ['update:modelValue'],
		template: '<label><input type="checkbox" :checked="modelValue" @change="$emit(\'update:modelValue\', $event.target.checked)"><slot /></label>',
	},
	NcTextField: {
		props: ['modelValue', 'label'],
		emits: ['update:modelValue'],
		template: '<input :aria-label="label" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)">',
	},
	NcSelect: {
		name: 'NcSelect',
		props: ['modelValue', 'options', 'inputLabel'],
		emits: ['update:modelValue'],
		template: '<div class="select-stub" />',
	},
}

const ROUTES = {
	'/apps/openregister/api/credentials': { results: [
		{ id: 'c1', name: 'Mijn GitHub-token', provider: 'github' },
		{ id: 'c2', name: 'Mollie', provider: 'mollie' },
	] },
	'/apps/openregister/api/preferences/federated-config-credential': { value: 'c1' },
	'/apps/openregister/api/federated-config/public-key': { publicKey: 'ed25519-PUBLIC-KEY' },
	'/apps/openregister/api/federated-config/types': { types: [
		{ id: 'openregister.configset', name: 'Configuration set', topic: 'openregister-configset' },
		{ id: 'broken', name: 'No topic' },
	] },
	'/apps/openregister/api/federated-config/discover': { results: [
		{ repo: 'gemeente-x/zaaktypen', name: 'zaaktypen', description: 'Zaaktypen van gemeente X', url: 'https://github.com/gemeente-x/zaaktypen' },
	] },
}

/**
 * Mount the pane over the canned routes.
 *
 * @param {object} overrides Route answers to replace.
 * @return {Promise<object>} The wrapper.
 */
async function mountPane(overrides = {}) {
	const routes = { ...ROUTES, ...overrides }
	axios.get.mockImplementation((url) => {
		const answer = routes[url]
		return answer instanceof Error ? Promise.reject(answer) : Promise.resolve({ data: answer })
	})
	axios.put.mockResolvedValue({ data: { value: 'c1' } })
	const wrapper = mount(CnConfigurationStore, { global: { stubs: STUBS } })
	await flushPromises()
	return wrapper
}

/**
 * The select stub with the given label.
 *
 * @param {object} wrapper The pane.
 * @param {string} label The input label.
 * @return {object} The select.
 */
function selectWithLabel(wrapper, label) {
	return wrapper.findAllComponents({ name: 'NcSelect' }).find((s) => s.props('inputLabel') === label)
}

describe('CnConfigurationStore', () => {
	beforeEach(() => {
		axios.get.mockReset()
		axios.put.mockReset()
		axios.post.mockReset()
	})

	it('offers only GitHub credentials, plus none, and selects the stored choice', async () => {
		const wrapper = await mountPane()
		const select = selectWithLabel(wrapper, 'Credential used to publish and search')
		expect(select.props('options').map((o) => o.id)).toEqual(['', 'c1'])
		expect(select.props('modelValue')).toEqual({ id: 'c1', label: 'Mijn GitHub-token' })
	})

	it('stores the chosen credential as the preference the engine reads', async () => {
		const wrapper = await mountPane()
		const select = selectWithLabel(wrapper, 'Credential used to publish and search')
		select.vm.$emit('update:modelValue', { id: '', label: 'none' })
		await flushPromises()
		expect(axios.put).toHaveBeenCalledWith('/apps/openregister/api/preferences/federated-config-credential', { value: '' })
		expect(wrapper.emitted('credential-change')).toEqual([['']])
		expect(wrapper.find('[data-testid="config-store-credential-saved"]').exists()).toBe(true)
	})

	it('names a stored credential that is gone instead of showing none', async () => {
		const wrapper = await mountPane({ '/apps/openregister/api/preferences/federated-config-credential': { value: 'gone' } })
		const select = selectWithLabel(wrapper, 'Credential used to publish and search')
		expect(select.props('modelValue').id).toBe('gone')
	})

	it('shows the signing key of this instance', async () => {
		const wrapper = await mountPane()
		expect(wrapper.find('[data-testid="config-store-key"]').text()).toBe('ed25519-PUBLIC-KEY')
	})

	it('says Copied only when the clipboard took the key', async () => {
		const wrapper = await mountPane()
		Object.assign(navigator, { clipboard: { writeText: jest.fn().mockRejectedValue(new Error('denied')) } })
		await wrapper.find('[data-testid="config-store-key-copy"]').trigger('click')
		await flushPromises()
		expect(wrapper.find('[data-testid="config-store-key-copy"]').text()).toBe('Copy')
		expect(wrapper.text()).toContain('Copying is not possible here.')

		navigator.clipboard.writeText = jest.fn().mockResolvedValue()
		await wrapper.find('[data-testid="config-store-key-copy"]').trigger('click')
		await flushPromises()
		expect(navigator.clipboard.writeText).toHaveBeenCalledWith('ed25519-PUBLIC-KEY')
		expect(wrapper.find('[data-testid="config-store-key-copy"]').text()).toBe('Copied')
	})

	it('browses the published repositories of a chosen type', async () => {
		const wrapper = await mountPane()
		const types = selectWithLabel(wrapper, 'Kind of configuration')
		expect(types.props('options').map((o) => o.id)).toEqual(['openregister.configset'])
		types.vm.$emit('update:modelValue', types.props('options')[0])
		await flushPromises()
		expect(axios.get).toHaveBeenCalledWith('/apps/openregister/api/federated-config/discover', { params: { topic: 'openregister-configset' } })
		const link = wrapper.find('[data-testid="config-store-results"] a')
		expect(link.text()).toBe('zaaktypen')
		expect(link.attributes('href')).toBe('https://github.com/gemeente-x/zaaktypen')
		expect(link.attributes('rel')).toContain('noopener')
	})

	it('fails soft per part when OpenRegister cannot answer', async () => {
		const wrapper = await mountPane({
			'/apps/openregister/api/credentials': new Error('404'),
			'/apps/openregister/api/federated-config/public-key': new Error('500'),
			'/apps/openregister/api/federated-config/types': new Error('500'),
		})
		expect(wrapper.find('[data-testid="config-store-credentials-error"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="config-store-key-error"]').exists()).toBe(true)
		expect(wrapper.find('[data-testid="config-store-types-error"]').exists()).toBe(true)
	})

	it('offers publishing only once a credential is chosen', async () => {
		const wrapper = await mountPane({ '/apps/openregister/api/preferences/federated-config-credential': { value: '' } })
		expect(wrapper.find('[data-testid="config-store-publish"]').exists()).toBe(false)
		expect(wrapper.find('[data-testid="config-store-publish-unavailable"]').exists()).toBe(true)
	})

	it('publishes the chosen kind to the repository and file', async () => {
		const wrapper = await mountPane()
		axios.post.mockResolvedValue({ data: { published: true, path: 'openregister-configset.json', status: 201 } })
		const type = selectWithLabel(wrapper, 'Kind of configuration to publish')
		type.vm.$emit('update:modelValue', type.props('options')[0])
		await flushPromises()
		expect(wrapper.find('[data-testid="config-store-publish-path"]').element.value).toBe('openregister-configset.json')
		expect(wrapper.find('[data-testid="config-store-publish-submit"]').attributes('disabled')).toBeDefined()
		await wrapper.find('[data-testid="config-store-publish-repo"]').setValue('gemeente-x/configuratie')
		await wrapper.find('[data-testid="config-store-publish-private"] input').setValue(true)
		await wrapper.find('[data-testid="config-store-publish-submit"]').trigger('click')
		await flushPromises()
		expect(axios.post).toHaveBeenCalledWith('/apps/openregister/api/federated-config/publish', {
			type: 'openregister.configset',
			repo: 'gemeente-x/configuratie',
			path: 'openregister-configset.json',
			visibility: 'private',
		})
		expect(wrapper.find('[data-testid="config-store-published"] a').attributes('href'))
			.toBe('https://github.com/gemeente-x/configuratie/blob/main/openregister-configset.json')
		expect(wrapper.emitted('published')).toEqual([[{ type: 'openregister.configset', repo: 'gemeente-x/configuratie', path: 'openregister-configset.json' }]])
	})

	it('says why a publish was refused', async () => {
		const wrapper = await mountPane()
		axios.post.mockRejectedValue({ response: { status: 400, data: { error: 'No store credential selected.' } } })
		const type = selectWithLabel(wrapper, 'Kind of configuration to publish')
		type.vm.$emit('update:modelValue', type.props('options')[0])
		await wrapper.find('[data-testid="config-store-publish-repo"]').setValue('gemeente-x/configuratie')
		await wrapper.find('[data-testid="config-store-publish-submit"]').trigger('click')
		await flushPromises()
		expect(wrapper.find('[data-testid="config-store-publish-error"]').text()).toBe('Publishing failed: {message}')

		axios.post.mockRejectedValue({ response: { status: 403, data: {} } })
		await wrapper.find('[data-testid="config-store-publish-submit"]').trigger('click')
		await flushPromises()
		expect(wrapper.find('[data-testid="config-store-publish-error"]').text()).toBe('You are not allowed to publish configuration.')
	})

	it('has Dutch for every string and no em-dash', () => {
		const source = fs.readFileSync(path.join(__dirname, '../../src/components/CnConfigurationStore/CnConfigurationStore.vue'), 'utf8')
		const strings = [...source.matchAll(/t\('nextcloud-vue',\s*'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1])
		expect(strings.length).toBeGreaterThan(15)
		expect(strings.filter((s) => !nl[s])).toEqual([])
		expect(source).not.toMatch(/—/)
	})
})
