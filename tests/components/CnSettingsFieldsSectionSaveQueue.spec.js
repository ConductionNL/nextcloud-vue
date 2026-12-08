/**
 * A change made while an auto-save runs is saved after it, and a reload
 * after that save does not overwrite it (dossiq#5354).
 */
import axios from '@nextcloud/axios'
import { flushPromises, mount } from '@vue/test-utils'
import CnSettingsFieldsSection from '../../src/components/CnSettingsFieldsSection/CnSettingsFieldsSection.vue'

jest.mock('@nextcloud/axios', () => ({ __esModule: true, default: { get: jest.fn(), request: jest.fn() } }))

const STUBS = {
	NcCheckboxRadioSwitch: { props: ['modelValue', 'type'], emits: ['update:modelValue'], template: '<label class="switch"><input type="checkbox" :checked="modelValue" @change="$emit(\'update:modelValue\', $event.target.checked)"><slot /></label>' },
	NcSettingsSection: { props: ['name'], template: '<section><slot /></section>' },
	NcNoteCard: { template: '<div><slot /></div>' },
	NcButton: { props: ['disabled'], template: '<button :disabled="disabled"><slot /></button>' },
}

const FIELDS = [{ key: 'digest', label: 'Daily digest', type: 'switch' }]

/**
 * @param {object} props Extra props.
 * @return {Promise<object>}
 */
async function mountSection(props = {}) {
	const wrapper = mount(CnSettingsFieldsSection, {
		props: { appId: 'myapp', name: 'Daily overview', fields: FIELDS, autoSave: true, saveAll: true, ...props },
		global: { stubs: STUBS },
	})
	await flushPromises()
	return wrapper
}

/**
 * Flip the switch through the component's own setter, as the control does.
 *
 * @param {object} wrapper The mounted section.
 * @param {boolean} value The new value.
 * @return {void}
 */
function flip(wrapper, value) {
	wrapper.vm.setValue(FIELDS[0], value)
}

describe('CnSettingsFieldsSection save queue', () => {
	let stored
	let release

	beforeEach(() => {
		jest.useFakeTimers()
		stored = true
		axios.get.mockReset()
		axios.request.mockReset()
		axios.get.mockImplementation(() => Promise.resolve({ data: { digest: stored } }))
		// The first request waits until the test releases it.
		axios.request.mockImplementation(({ data }) => new Promise((resolve) => {
			release = () => {
				stored = data.digest
				resolve({ data: {} })
			}
		}))
	})

	afterEach(() => {
		jest.useRealTimers()
	})

	it('saves a change made during a running save once that save finishes; the last change wins', async () => {
		const wrapper = await mountSection({ reloadAfterSave: true })

		flip(wrapper, false)
		jest.runOnlyPendingTimers()
		await flushPromises()
		expect(axios.request).toHaveBeenCalledTimes(1)
		expect(axios.request.mock.calls[0][0].data).toEqual({ digest: false })

		flip(wrapper, true)
		jest.runOnlyPendingTimers()
		await flushPromises()
		// Still one request: the second waits for the first.
		expect(axios.request).toHaveBeenCalledTimes(1)

		release()
		await flushPromises()
		// No reload overwrote the newer choice before it was sent.
		expect(wrapper.vm.form.digest).toBe(true)
		await wrapper.vm.$nextTick()
		await flushPromises()
		expect(axios.request).toHaveBeenCalledTimes(2)
		expect(axios.request.mock.calls[1][0].data).toEqual({ digest: true })

		release()
		await flushPromises()
		expect(stored).toBe(true)
		expect(wrapper.vm.form.digest).toBe(true)
		expect(wrapper.vm.dirty).toBe(false)
	})

	it('keeps a change made during the request dirty without saveAll', async () => {
		const wrapper = await mountSection({ saveAll: false })

		flip(wrapper, false)
		jest.runOnlyPendingTimers()
		await flushPromises()
		flip(wrapper, true)
		jest.runOnlyPendingTimers()
		await flushPromises()

		release()
		await flushPromises()
		await wrapper.vm.$nextTick()
		await flushPromises()
		// true differs from the saved false, so it is sent.
		expect(axios.request).toHaveBeenCalledTimes(2)
		expect(axios.request.mock.calls[1][0].data).toEqual({ digest: true })
	})
})
