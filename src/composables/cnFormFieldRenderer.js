/**
 * cnFormFieldRenderer — shared field-renderer helper used by
 * `CnFormPage` (and, in a follow-up, `CnSettingsPage`'s bare-fields
 * branch).
 *
 * Maps a `formField` shape (the `$def` shared by
 * `pages[].config.sections[].fields[]` for `type: "settings"` and
 * `pages[].config.fields[]` for `type: "form"`) to one of the
 * library's input components. Emitted to keep the input-rendering
 * logic in one place — the settings page used to inline this switch
 * (and still does, until a follow-up DRY pass migrates it); the form
 * page consumes the shared helper from day one.
 *
 * Field shapes:
 *
 *  | `field.type`  | Component / behaviour                              |
 *  |---------------|----------------------------------------------------|
 *  | `boolean`     | NcCheckboxRadioSwitch                              |
 *  | `number`      | NcTextField type=number, value coerced to Number   |
 *  | `password`    | NcTextField type=password                          |
 *  | `string`      | NcTextField (default), or NcTextArea when         |
 *  |               | `field.widget === "textarea"`                      |
 *  | `enum`        | NcSelect, options shaped from `field.enum`/`field.options` |
 *  | `json`        | CnJsonViewer (read-only display in this rev)       |
 *  | `file`        | CnFileField, value is the picked file's `data:` URL |
 *  | `user`, `group` | CnDirectoryPicker, value is the picked id (a list with `multiple`) |
 *
 * A `file` field reads the file in the browser and holds its content as a
 * `data:` URL. It never holds a path or a URL, so the field cannot choose
 * where the file ends up: the receiver of the form payload does. For a
 * schema property of `type: "file"`, OpenRegister stores the content in the
 * object's own folder under a name it generates. `field.accept` narrows the
 * picker (HTML `accept` syntax) and `field.maxSize` caps the size in bytes
 * (default 1 MB, the library's inline-file cap).
 *
 * Unknown `field.type` values fall back to NcTextField and emit a
 * single `console.warn` so the consumer notices the typo.
 *
 * The helper exports a render-function — components consume it via
 * `<component :is="cnRenderFormField(...).renderer" v-bind="cnRenderFormField(...).bindings" />`
 * — but for Vue 2 + the test toolchain we use a small functional
 * resolver pattern: the helper returns `{ tag, props, listeners }`
 * the parent template binds via `<component :is>`. This keeps the
 * template trivially mountable in jest with the same component stubs
 * tests already use for CnSettingsPage.
 *
 * manifest-form-logic (REQ-MFL-11) adds an optional `error` argument.
 * When set, components in the `NcInputField` family (`string`, `number`,
 * `password`, and `string-textarea` when `NcTextArea` is available, plus
 * the unknown-type `fallback`) receive the NC-standard `error: true` +
 * `helperText: <message>` props, which paint the input's error state and
 * announce the message natively. `boolean` / `enum` / `json` bindings and
 * the native-`<textarea>` fallback are left untouched — `CnFormPage`
 * renders an adjacent `role="alert"` element for those instead.
 *
 * @param {object} args
 * @param {object} args.field   The formField shape.
 * @param {unknown}      args.value   Current value for `field.key`.
 * @param {(value: unknown) => void} args.onInput Callback invoked with the new value.
 * @param {(key: string) => string} [args.t]   Optional translator for `field.label`.
 * @param {string|null} [args.error] Optional validation failure message (REQ-MFL-11).
 * @param {object}  [args.componentMap] Optional override map from
 *   widget id → Vue component. Defaults to the library's standard
 *   set (`NcCheckboxRadioSwitch`, `NcTextField`, `NcTextArea`,
 *   `NcSelect`, `CnJsonViewer`).
 *
 * @return {{ tag: object, props: object, listeners: object }}
 */
// READ THIS BEFORE MAKING `NcTextArea` LAZY AGAIN.
//
// This module used to resolve NcTextArea through a CommonJS `require` call
// for `@nextcloud/vue` inside a try/catch, on the theory that "NcTextArea is
// not always exported under the same path across @nextcloud/vue versions".
// That call could never succeed in any consumer:
//
//   - this file is ESM and ships to `dist/esm/**`, where `require` is not
//     defined at all;
//   - `@nextcloud/vue@9`'s `exports` map declares ONLY an `import`
//     condition ("." → { types, import }) — there is no `require`
//     condition, so even a CommonJS consumer resolving the same specifier
//     gets ERR_PACKAGE_PATH_NOT_EXPORTED.
//
// So the catch always fired, `NcTextArea` was permanently `null`, and every
// `field.widget === 'textarea'` silently degraded to a bare `<textarea>`
// (losing the label wiring and the `error`/`helperText` state) with NO
// runtime error — plus a "require is not defined"/"cannot be resolved"
// build warning in every consuming app.
//
// NcTextArea is a plain named export of `@nextcloud/vue` v9 (verified
// against 9.9.0's `dist/index.mjs`), i.e. exactly the same kind of export as
// the three next to it, so it is imported statically like them. If a future
// @nextcloud/vue really does drop it, the named import resolves to
// `undefined` rather than throwing — and that case is made OBSERVABLE by
// `NC_TEXT_AREA_AVAILABLE` plus the one-time warning on the fallback path,
// instead of being swallowed the way the try/catch swallowed it.
import {
	NcCheckboxRadioSwitch,
	NcSelect,
	NcTextArea,
	NcTextField,
} from '@nextcloud/vue'
import CnAudioCapture from '../components/CnAudioCapture/CnAudioCapture.vue'
import CnDirectoryPicker from '../components/CnDirectoryPicker/CnDirectoryPicker.vue'
import CnFileField from '../components/CnFileField/CnFileField.vue'
import CnGeoCaptureField from '../components/CnGeoCaptureField/CnGeoCaptureField.vue'
import CnJsonViewer from '../components/CnJsonViewer/CnJsonViewer.vue'
import CnScanField from '../components/CnScanField/CnScanField.vue'
import CnSignatureCapture from '../components/CnSignatureCapture/CnSignatureCapture.vue'
import CnSubObjectsField from '../components/CnSubObjectsField/CnSubObjectsField.vue'
import { typedSignatureImage } from '../utils/signatureImage.js'

/**
 * Whether the installed `@nextcloud/vue` actually provided `NcTextArea`.
 *
 * Exported so a consumer (or a test) can assert the textarea path is the
 * REAL component rather than the degraded native-`<textarea>` fallback. The
 * previous silent-`null` behaviour is precisely what made this
 * unobservable — a flag someone can read is the minimum bar for a fallback.
 *
 * @type {boolean}
 */
export const NC_TEXT_AREA_AVAILABLE = Boolean(NcTextArea)

const DEFAULT_COMPONENT_MAP = Object.freeze({
	boolean: NcCheckboxRadioSwitch,
	number: NcTextField,
	password: NcTextField,
	string: NcTextField,
	'string-textarea': NcTextArea,
	enum: NcSelect,
	json: CnJsonViewer,
	file: CnFileField,
	signature: CnSignatureCapture,
	audio: CnAudioCapture,
	location: CnGeoCaptureField,
	scan: CnScanField,
	user: CnDirectoryPicker,
	group: CnDirectoryPicker,
	'sub-objects': CnSubObjectsField,
})

/**
 * The value a signature field stores for a capture payload: the drawn PNG,
 * or the typed name drawn onto a PNG; null when there is nothing to store.
 *
 * @param {object|null} payload CnSignatureCapture's `change` payload.
 * @param {string} [font] The typed-signature font.
 * @return {string|null} A `data:image/png` URL or null.
 * @spec openspec/changes/form-signature-audio-location-fields/specs/manifest-form-logic/spec.md#requirement-a-signature-is-sent-as-a-png-image
 */
export function signatureValue(payload, font) {
	if (!payload || !payload.value) {
		return null
	}
	if (payload.mode === 'typed') {
		return typedSignatureImage(payload.value, font ? { font } : {})
	}
	return payload.value
}

const KNOWN_TYPES = ['boolean', 'number', 'password', 'string', 'enum', 'json', 'file', 'signature', 'audio', 'location', 'scan']

/**
 * The place a `location` field holds: its own value when it has one, else
 * the `latField` / `lngField` (and `accuracyField`) values of the form.
 *
 * @param {object} field The field.
 * @param {unknown} value The field's own value.
 * @param {object} values The form's values.
 * @return {object|null} `{ lat, lng, accuracy? }`, or null.
 */
function locationValue(field, value, values) {
	if (value && typeof value === 'object') {
		return value
	}
	const lat = field.latField ? values[field.latField] : undefined
	const lng = field.lngField ? values[field.lngField] : undefined
	if (typeof lat !== 'number' || typeof lng !== 'number') {
		return null
	}
	return { lat, lng, ...(field.accuracyField && typeof values[field.accuracyField] === 'number' ? { accuracy: values[field.accuracyField] } : {}) }
}

/**
 * The writes a captured place makes: the latitude and longitude (and the
 * accuracy) into the fields a `location` field names, or the place itself
 * under the field's key when it names none.
 *
 * @param {object} field The location field.
 * @param {object|null} place The captured place.
 * @return {object} Field key to value.
 * @spec openspec/specs/form-device-fields/spec.md#requirement-a-form-can-ask-for-a-signature-a-spoken-note-and-a-position
 */
export function locationWrites(field, place) {
	if (!field.latField || !field.lngField) {
		return { [field.key]: place || null }
	}
	const writes = {
		[field.latField]: place && typeof place.lat === 'number' ? place.lat : null,
		[field.lngField]: place && typeof place.lng === 'number' ? place.lng : null,
	}
	if (field.accuracyField) {
		writes[field.accuracyField] = place && typeof place.accuracy === 'number' ? place.accuracy : null
	}
	return writes
}

const warned = new Set()

/**
 * Coerce an enum field's options into the `{ label, value }` shape
 * NcSelect expects. Accepts:
 *  - `field.enum: ['a', 'b']` (preferred per the formField $def)
 *  - `field.options: [{ label, value }]` (legacy CnSettingsPage shape)
 *  - mixed `[{ label, value }, 'literal']`
 *
 * @param {object} field A formField descriptor carrying its choices on either
 *   `field.enum` (preferred) or the legacy `field.options`.
 * @param {(text: string) => string} [translate] Translator for each option label (identity by default).
 * @return {Array<{label: string, value: unknown}>} The NcSelect options; bare literals
 *   become `{label: String(entry), value: entry}`.
 */
function resolveEnumOptions(field, translate = (k) => k) {
	const raw = Array.isArray(field.enum)
		? field.enum
		: (Array.isArray(field.options) ? field.options : [])
	return raw.map((entry) => {
		if (entry && typeof entry === 'object' && 'value' in entry) {
			return { label: translate(String(entry.label ?? entry.value)), value: entry.value }
		}
		return { label: translate(String(entry)), value: entry }
	})
}

/**
 * Resolve render bindings for a single form field.
 *
 * @param {object} args See module docblock.
 * @param {object} args.field The formField shape.
 * @param {unknown} args.value Current value for `field.key`.
 * @param {(value: unknown) => void} args.onInput Callback invoked with the new value.
 * @param {(key: string) => string} [args.t] Optional translator for `field.label`.
 * @param {string|null} [args.error] Optional validation failure message (REQ-MFL-11).
 * @param {object} [args.componentMap] Optional override map from widget id to Vue component.
 * @param {object} [args.values] The whole form's values, which a `location` field reads its `latField` / `lngField` from.
 * @return {{ tag: object|string, props: object, listeners: object, kind: string }}
 * @spec openspec/changes/form-page-action-mode/specs/manifest-form-page-type/spec.md#requirement-a-form-field-can-pick-a-nextcloud-user-or-group
 */
export function cnRenderFormField({ field, value, values, onInput, t, error, componentMap } = {}) {
	if (!field || typeof field !== 'object' || typeof field.key !== 'string') {
		return null
	}
	const map = { ...DEFAULT_COMPONENT_MAP, ...(componentMap || {}) }
	const translate = typeof t === 'function' ? t : (k) => k
	const label = translate(field.label || field.key)

	let result = null

	const isSubObjects = field.widget === 'sub-objects' || (field.type === 'array' && field.items && field.items.type === 'object')

	if (isSubObjects) {
		// A list of objects: a table of rows edited one at a time in a dialog.
		const maxItems = Number(field.maxItems)
		result = {
			kind: 'sub-objects',
			tag: map['sub-objects'],
			props: {
				modelValue: Array.isArray(value) ? value : [],
				items: field.items && typeof field.items === 'object' ? field.items : { properties: {} },
				inputLabel: label,
				...(field.addLabel ? { addLabel: translate(field.addLabel) } : {}),
				...(field.itemLabel ? { itemLabel: translate(field.itemLabel) } : {}),
				...(Number.isFinite(maxItems) && maxItems > 0 ? { maxItems } : {}),
			},
			listeners: {
				'update:modelValue': (next) => onInput(next),
			},
		}
	} else if (field.type === 'boolean') {
		result = {
			kind: 'boolean',
			tag: map.boolean,
			props: {
				checked: !!value,
				label,
			},
			listeners: {
				'update:checked': (next) => onInput(next),
			},
			labelText: label,
		}
	} else if (field.type === 'number') {
		result = {
			kind: 'number',
			tag: map.number,
			props: {
				label,
				type: 'number',
				modelValue: value === null || value === undefined ? '' : String(value),
			},
			listeners: {
				'update:modelValue': (next) => onInput(next === '' ? null : Number(next)),
			},
		}
	} else if (field.type === 'password') {
		result = {
			kind: 'password',
			tag: map.password,
			props: {
				label,
				type: 'password',
				modelValue: value === null || value === undefined ? '' : String(value),
			},
			listeners: {
				'update:modelValue': (next) => onInput(next),
			},
		}
	} else if (field.type === 'enum') {
		const options = resolveEnumOptions(field, translate)
		const selected = options.find((o) => o.value === value) ?? null
		result = {
			kind: 'enum',
			tag: map.enum,
			props: {
				inputLabel: label,
				options,
				modelValue: selected,
			},
			listeners: {
				// @nextcloud/vue 9's NcSelect declares `emits: [" ", "update:modelValue"]`
				// and never emits `input`. Because `input` is not a declared component
				// emit, Vue 3 does NOT treat `@input` as a component listener — it falls
				// through to the root element as a NATIVE DOM listener, firing on every
				// keystroke in NcSelect's `.vs__search` box with a raw Event (`next?.value`
				// reads `undefined` off it), silently overwriting the field on every
				// keypress. Same bug class as commit 05f540fa fixed elsewhere in this
				// library; this composable was missed. `update:modelValue` emits the
				// selected OPTION object here (no `reduce` prop), hence `next?.value`.
				'update:modelValue': (next) => onInput(next?.value),
			},
		}
	} else if (field.type === 'json') {
		result = {
			kind: 'json',
			tag: map.json,
			props: {
				// CnJsonViewer takes text: a structured answer (a list, an
				// object) is shown as its JSON, not passed through raw.
				value: value === null || value === undefined || typeof value === 'string' ? (value ?? null) : JSON.stringify(value, null, 2),
				label,
			},
			listeners: {},
		}
	} else if (field.type === 'file') {
		// The value is content, never a location: CnFileField emits the
		// picked file as a `data:` URL (or null on Remove file), and only
		// forwards `accept` / `maxSize`. Where the content is stored is the
		// payload receiver's decision, not the manifest's. A validation
		// `error` is NOT bound here: CnFileField is not an NcInputField, so
		// CnFormPage renders its adjacent role="alert" for it, as it does for
		// `enum` and `json`.
		const maxSize = Number(field.maxSize)
		result = {
			kind: 'file',
			tag: map.file,
			props: {
				label,
				modelValue: value ?? null,
				accept: typeof field.accept === 'string' ? field.accept : '',
				...(Number.isFinite(maxSize) && maxSize > 0 ? { maxSize } : {}),
				...(field.multiple === true ? { multiple: true } : {}),
				...(field.capture === 'environment' || field.capture === 'user' ? { capture: field.capture } : {}),
			},
			listeners: {
				'update:modelValue': (next) => onInput(next),
			},
		}
	} else if (field.type === 'signature') {
		// A signature is always a PNG `data:` URL, the content a file
		// property takes: a typed name is drawn in the signature font first.
		const typedFont = typeof field.typedFont === 'string' && field.typedFont !== '' ? field.typedFont : undefined
		result = {
			kind: 'signature',
			tag: map.signature,
			props: {
				allowTyped: field.allowTyped === true,
				allowDrawn: field.allowDrawn !== false,
				...(field.allowTyped === true && field.allowDrawn === false ? { initialMode: 'typed' } : {}),
				...(typedFont ? { typedFont } : {}),
				...(typeof value === 'string' && value !== '' ? { value } : {}),
			},
			listeners: {
				change: (payload) => onInput(signatureValue(payload, typedFont)),
			},
			labelText: label,
		}
	} else if (field.type === 'audio') {
		const maxSeconds = Number(field.maxSeconds)
		result = {
			kind: 'audio',
			tag: map.audio,
			props: {
				label,
				modelValue: typeof value === 'string' ? value : null,
				...(Number.isFinite(maxSeconds) && maxSeconds > 0 ? { maxSeconds } : {}),
			},
			listeners: {
				'update:modelValue': (next) => onInput(next),
			},
		}
	} else if (field.type === 'location') {
		// The place goes into `latField` / `lngField` (and `accuracyField`);
		// a host passing `onInput` receives the writes as `{ key: value }`
		// through `locationWrites`, applied by CnFormPage.
		result = {
			kind: 'location',
			tag: map.location,
			props: {
				modelValue: locationValue(field, value, values || {}),
				auto: field.auto === true,
				coordinates: true,
				mapPick: field.allowMapPick !== false,
			},
			listeners: {
				'update:modelValue': (next) => onInput(next),
			},
			labelText: label,
		}
	} else if (field.type === 'user' || field.type === 'group') {
		// A Nextcloud user or group, searched as the person types. The value is
		// the picked id, or a list of ids when `field.multiple` is true.
		const multiple = field.multiple === true
		result = {
			kind: field.type,
			tag: map[field.type],
			props: {
				kind: field.type,
				label,
				multiple,
				modelValue: multiple
					? (Array.isArray(value) ? value : [])
					: (value === null || value === undefined || value === '' ? null : String(value)),
				clearable: field.required !== true,
			},
			listeners: {
				'update:modelValue': (next) => onInput(next),
			},
		}
	} else if (field.type === 'scan') {
		// A string filled by typing or by scanning a code with the camera.
		result = {
			kind: 'scan',
			tag: map.scan,
			props: {
				label,
				modelValue: value === null || value === undefined ? null : String(value),
				formats: Array.isArray(field.formats) ? field.formats : [],
			},
			listeners: {
				'update:modelValue': (next) => onInput(next),
			},
		}
	} else if (field.type === 'string') {
		const isTextarea = field.widget === 'textarea'
		if (isTextarea) {
			// NcTextArea is preferred; otherwise fall back to a plain
			// <textarea> rendered via the host template. The renderer
			// returns `tag: 'textarea'` so the consumer's `<component :is>`
			// resolves to the native element.
			//
			// The fallback is degraded (no NC label wiring, no native
			// `error`/`helperText` state), so taking it is WARNED about once
			// per process. It used to be taken unconditionally and silently,
			// because the CommonJS lookup that fed `NcTextArea` could never
			// resolve from an ESM build.
			if (!map['string-textarea'] && !warned.has('__no-nc-textarea')) {
				warned.add('__no-nc-textarea')
				// eslint-disable-next-line no-console
				console.warn('[cnRenderFormField] NcTextArea is unavailable from @nextcloud/vue; '
					+ 'falling back to a bare <textarea> for `widget: "textarea"` fields. '
					+ 'The fallback has no label wiring and no error/helperText state. '
					+ 'Check that @nextcloud/vue satisfies the peer range, or pass '
					+ 'componentMap["string-textarea"] explicitly.')
			}
			result = {
				kind: 'string-textarea',
				tag: map['string-textarea'] || 'textarea',
				props: {
					label,
					modelValue: value === null || value === undefined ? '' : String(value),
					rows: 4,
				},
				listeners: {
					'update:modelValue': (next) => onInput(next),
					input: (event) => {
						// Native textarea path — `event` is the InputEvent.
						const next = event && event.target ? event.target.value : event
						onInput(next)
					},
				},
			}
		} else {
			result = {
				kind: 'string',
				tag: map.string,
				props: {
					label,
					modelValue: value === null || value === undefined ? '' : String(value),
				},
				listeners: {
					'update:modelValue': (next) => onInput(next),
				},
			}
		}
	} else if (!KNOWN_TYPES.includes(field.type)) {
		// Unknown type — warn ONCE per type and fall back to NcTextField.
		if (!warned.has(field.type)) {
			warned.add(field.type)
			// eslint-disable-next-line no-console
			console.warn(`[cnRenderFormField] Unknown field.type "${field.type}" for field "${field.key}". Falling back to NcTextField. Known types: ${KNOWN_TYPES.join(', ')}.`)
		}
		result = {
			kind: 'fallback',
			tag: map.string,
			props: {
				label,
				modelValue: value === null || value === undefined ? '' : String(value),
			},
			listeners: {
				'update:modelValue': (next) => onInput(next),
			},
		}
	}

	// Should be unreachable given the KNOWN_TYPES check above.
	if (!result) {
		return null
	}

	// manifest-form-logic (REQ-MFL-11): NcInputField-family kinds get the
	// NC-standard error props. `string-textarea` only qualifies when
	// NcTextArea resolved (native <textarea> has no such props — CnFormPage
	// renders the adjacent role="alert" fallback for that case instead).
	const supportsNativeError = ['string', 'number', 'password', 'fallback'].includes(result.kind)
		|| (result.kind === 'string-textarea' && result.tag !== 'textarea')
	if (error && supportsNativeError) {
		result.props = { ...result.props, error: true, helperText: error }
	}

	return result
}

export default cnRenderFormField
