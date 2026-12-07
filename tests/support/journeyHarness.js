/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Shared fixtures for the journey specs: an in-memory run API, stubs for the
 * Nextcloud components, and a way to fill the current form step and advance.
 */

export const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

export const stubs = {
	CnPageHeader: true,
	NcButton: {
		template: '<button class="nc-button-stub" :type="type" :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
		props: ['type', 'variant', 'disabled'],
		emits: ['click'],
	},
	NcLoadingIcon: { template: '<span />' },
	NcNoteCard: { template: '<div class="nc-note-stub"><slot /></div>' },
	NcDialog: { template: '<div class="nc-dialog-stub"><slot /></div>', props: ['name', 'size'] },
	Send: { template: '<span />' },
	NcTextField: {
		template: '<input class="nc-textfield-stub" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
		props: ['label', 'modelValue', 'error', 'helperText'],
	},
}

export const journey = {
	id: 'permit',
	title: 'Permit',
	steps: [
		{ id: 'who', type: 'form', title: 'Who', form: { fields: [{ key: 'name', type: 'string', label: 'Name', validation: { required: true } }] } },
		{
			id: 'kind',
			type: 'form',
			title: 'Kind',
			form: { fields: [{ key: 'kind', type: 'string', label: 'Kind' }] },
			branch: [{ when: { field: 'kind', op: 'eq', value: 'big' }, goto: 'extra' }],
		},
		{ id: 'small', type: 'form', title: 'Small', form: { fields: [{ key: 'note', type: 'string', label: 'Note' }] } },
		{
			id: 'extra',
			type: 'form',
			title: 'Extra',
			condition: { field: 'kind', op: 'eq', value: 'big' },
			form: { fields: [{ key: 'size', type: 'string', label: 'Size' }] },
		},
		{ id: 'check', type: 'review', title: 'Check', writes: [{ as: 'permit', register: 'permits', schema: 'permit' }] },
	],
}

/** The field names a client step asks for. */
const fieldsOfStep = (step) => ((step.form && step.form.fields) || []).map((f) => f.key)

/**
 * An in-memory stand-in for OpenRegister's journey-run API as served:
 * `POST …/runs/answer`, `POST …/runs/save` (a draft, by id) and
 * `GET …/runs/resume?run=` (flat answers and the first step not fully
 * answered). Returns `{ api, runs, calls }`.
 *
 * @param {object} [def] The journey the server holds, to derive the reached step.
 */
export function fakeRunApi(def) {
	const runs = {}
	const calls = []
	let n = 0
	const reached = (answers) => {
		const held = def || journey
		const leaves = []
		for (const s of held.steps || []) {
			leaves.push(...(Array.isArray(s.steps) && s.steps.length > 0 ? s.steps : [s]))
		}
		const open = leaves.find((s) => s.type === 'form' && fieldsOfStep(s).some((k) => !(k in answers)))
		return open ? open.id : (leaves[leaves.length - 1] || {}).id
	}
	const api = async (url, options = {}) => {
		const method = options.method || 'GET'
		const body = options.body ? JSON.parse(options.body) : null
		calls.push({ url, method, body, query: options.query || null, headers: options.headers || null })
		if (method === 'POST' && /\/runs\/save$/.test(url)) {
			const id = body._draft || `run-${++n}`
			runs[id] = { ...(runs[id] || {}), id, journey: (url.match(/journeys\/([^/]+)\/runs/) || [])[1], answers: { ...body.answers } }
			return { id, status: 'draft' }
		}
		if (method === 'POST' && /\/runs\/answer$/.test(url)) {
			if (body._draft && runs[body._draft]) {
				runs[body._draft].committed = true
			}
			return { journey: (url.match(/journeys\/([^/]+)\/runs/) || [])[1], step: body.step, next: null, fields: [], committed: null }
		}
		if (method === 'GET' && /\/runs\/resume$/.test(url)) {
			const run = runs[(options.query || {}).run]
			if (!run || run.committed) {
				throw new Error('This run does not exist.')
			}
			return { journey: run.journey, run: run.id, step: run.step || reached(run.answers), fields: [], answers: { ...run.answers }, updatedAt: '2026-12-07T12:00:00Z' }
		}
		throw new Error(`No route: ${method} ${url}`)
	}
	return { api, runs, calls }
}

/** Fill the form on screen and press Next. */
export async function fillAndNext(wrapper, values) {
	const form = wrapper.findComponent({ name: 'CnFormPage' })
	for (const [key, value] of Object.entries(values)) {
		form.vm.updateField(key, value)
	}
	await wrapper.find('form').trigger('submit')
	await flush()
	await flush()
}

export const currentTitle = (wrapper) => wrapper.find('.cn-journey__title').text()
