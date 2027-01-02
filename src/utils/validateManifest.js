// Single source of truth for "which widget keys does the library render
// itself?", bound to the runtime registries by
// tests/utils/libraryWidgetKeys.spec.js so the two cannot drift apart again.
// The built-in files-browser column names, imported from the component that
// renders them so the validator and the browser cannot disagree about which
// names exist.
import { BUILT_IN_FILE_COLUMNS } from '../components/CnFilesBrowser/filesBrowserColumns.js'
import { LIBRARY_PAGE_TEMPLATES } from '../pageTemplates/index.js'
import { COMPUTE_KINDS } from './computeField.js'
import { LIBRARY_WIDGET_KEYS } from './libraryWidgetKeys.js'
import { offlineFormProblem, registersBySchema } from './offlineManifest.js'
// The same resolver CnIndexPage orders row actions with, so the placement warnings measure the order that actually renders.
import { resolveRowActions } from './resolveRowActions.js'
// Shared slot→columns resolution so the validator's grid bound matches the
// renderer (CnWidgetGrid) exactly. A mismatch would let a manifest pass
// validation yet clip at render time.
import { resolveSlotColumns } from './resolveSlotColumns.js'
// The standalone validator is pre-compiled at build time by
// scripts/build-validators.js. It does NOT use new Function() at
// runtime, which is required because Nextcloud's CSP blocks unsafe-eval
// (EvalError on every v2 app boot without this). See ADR-036.
//
// The file is regenerated on every `npm run build` and `npm test`
// via the `build:validators` script, and is gitignored.
import _compiledValidateV2 from './validateManifestV2.compiled.js'

// CJS/ESM interop: compiled file exports default via module.exports.default
// in some bundlers. Unwrap when present.
const _validateV2Schema = _compiledValidateV2.default || _compiledValidateV2

/** Module-level flag so the unknown-$schema console.warn fires only once. */
let _unknownSchemaWarned = false

/**
 * The v2 schema URL suffix used for dispatch detection.
 */
const V2_SCHEMA_SUFFIX = '/app-manifest-v2.schema.json'

/**
 * Convert an Ajv ErrorObject's instancePath + message to a bracket-path
 * string matching the v1 validator's format (e.g. "pages[0]/...").
 *
 * Ajv uses JSON Pointer paths like "/pages/0/widgets/1/gridWidth".
 * We convert the leading "/pages/0" segment to "pages[0]" and keep
 * the rest as slash-separated for consistency with v1.
 *
 * @param {import('ajv').ErrorObject} err - Ajv error object
 * @return {string} Formatted error message
 */
function ajvErrorToString(err) {
	// instancePath is like "/pages/0/widgets/1/gridWidth" or ""
	// keyword-based errors with no instancePath use the schemaPath
	const path = err.instancePath || err.schemaPath || ''

	// Convert /pages/0/... → pages[0]/...
	const bracketPath = path.replace(/^\//, '').replace(/\/(\d+)(\/|$)/g, '[$1]$2')

	const message = err.message || 'validation error'

	if (bracketPath) {
		return `${bracketPath}: ${message}`
	}
	return message
}

/**
 * Library built-in v2 widget keys. A `widgetKey` resolving to one of
 * these is rendered by a library `Cn*` SFC and does NOT count as a
 * custom registry component for the single-12×12-widget dashboard
 * rule (see the consumer below).
 *
 * This used to be a hand-written array carrying a comment telling the
 * next author to append new built-ins "in the same PR". Eleven keys
 * were listed while the library rendered forty-five, and nothing
 * failed, because the only symptom is a legitimate library dashboard
 * being told to redeclare itself as `type:"custom"`. The list now
 * lives in `utils/libraryWidgetKeys.js`, which
 * `tests/utils/libraryWidgetKeys.spec.js` holds to set equality
 * against the two registries that actually resolve a key at runtime —
 * `BUILT_IN_WIDGETS` and the dashboard catalog `CnWidgetGrid` falls
 * back to. Adding a widget to either registry without updating that
 * module now fails CI.
 *
 * Imported as bare strings on purpose: the registries themselves pull
 * in ~50 SFCs (leaflet, the chart stack), and `validateManifest.js` is
 * a lazily-loaded chunk that must stay cheap to import in Node.
 *
 * @type {Set<string>}
 */
const LIBRARY_BUILT_IN_WIDGET_KEYS = new Set(LIBRARY_WIDGET_KEYS)

/**
 * Required fields of a `connectors[]` entry (REQ-DIC-002). Mirrors the schema's
 * `required` list; tests/utils/validateManifest.connectors.spec.js holds the two equal.
 *
 * @type {string[]}
 */
export const CONNECTOR_REQUIRED_FIELDS = ['id', 'category', 'subCategory', 'adapterClass', 'label', 'icon', 'authModes', 'capabilities', 'rateLimits', 'pollingMode', 'schemaDiscovery', 'documentationUrl']

/**
 * Closed enum of valid chart `valueAxisBaseline` values — mirrors
 * `CnChartWidget`'s own prop validator. Checked post-schema because the key
 * sits inside the free-form widget `props` / `content` bag.
 *
 * @type {string[]}
 */
const CHART_VALUE_AXIS_BASELINES = ['auto', 'zero', 'fit']

/**
 * Validate a v2 manifest using the Ajv-compiled `app-manifest-v2.schema.json`.
 *
 * In addition to JSON Schema validation, applies the following post-schema
 * checks that cannot be expressed in pure JSON Schema:
 *  - `pages[].id` uniqueness across the array
 *  - `pages[].widgets[].id` uniqueness across the WHOLE manifest for every
 *    entry declaring `ncDashboard` (Nextcloud's widget namespace is per app,
 *    not per page)
 *  - `gridX + gridWidth <= 12` for every widget in every page (only on
 *    slots where gridColumns is 12 — i.e. all non-sidebar slots)
 *  - Single-12×12-custom-widget dashboard rule (ADR-036 Decision 1): a
 *    `pages[].type === "dashboard"` with exactly one `widgets[]` entry
 *    where `slot === "body"`, `gridX/gridY === 0`, `gridWidth/gridHeight
 *    === 12`, and `widgetKey` does NOT resolve to a library built-in.
 *  - `@resolve:` sentinel REJECTION on registry-key paths (mirrors v1 rules):
 *    `pages[].id`, `pages[].route`, `pages[].component`,
 *    `pages[].headerComponent`, `pages[].actionsComponent`,
 *    `pages[].slots.*`, `menu[].id`, `menu[].route`,
 *    `dependencies[]`, `version`
 *  - A `type: 'files'` page whose `config.columns` names a built-in column
 *    that does not exist, or declares one with an unknown `source` or an
 *    `attribute` source reading no property
 *  - A `config.folderSidebar.folders[]` scope naming a column key that the
 *    page's own `config.columns` does not declare (the page declares which
 *    columns it has; a scope only chooses among them)
 *
 * It also returns non-fatal `warnings`, which never affect `valid` (index pages with an `entitySource` are skipped):
 *  - A `"builtin:<id>"` placeholder whose built-in the manifest's toggles turn off
 *  - The built-in Delete enabled but not the last entry of the rendered row action order
 *
 * @spec openspec/specs/manifest-v2-schema/spec.md
 * @spec openspec/specs/index-page/spec.md
 * With `options.schemas`, a local-mode `visibleWhen` on a `tabs` widget tab must name a
 * property of the page's schema (tabs-widget-visible-if); without it that check is skipped,
 * since the manifest itself does not carry the object schema.
 *
 * @param {object} manifest The v2 manifest object to validate.
 * @param {object} [options] Optional validation options.
 * @param {object} [options.schemas] The object schemas, keyed by schema slug or `register/schema`.
 * @return {{ valid: boolean, errors: string[], warnings: string[] }}
 */
// The form-page-only field types that capture from the device.
const DEVICE_FIELD_TYPES = ['signature', 'audio', 'location']

export function validateManifestV2(manifest, options = {}) {
	// Clone so Ajv useDefaults mutations don't affect the caller's copy.
	const clone = JSON.parse(JSON.stringify(manifest))

	const ajvValid = _validateV2Schema(clone)
	const errors = []

	if (!ajvValid && _validateV2Schema.errors) {
		for (const err of _validateV2Schema.errors) {
			errors.push(ajvErrorToString(err))
		}
	}

	// --- Post-schema checks ---

	// 0. i18n (manifest-i18n-labels): labels only for declared languages, and the
	//    source language is not one of the languages translated into.
	if (clone.i18n && typeof clone.i18n === 'object' && Array.isArray(clone.i18n.languages)) {
		const declared = new Set(clone.i18n.languages)
		if (declared.has(clone.i18n.sourceLanguage)) {
			errors.push(`i18n/sourceLanguage: "${clone.i18n.sourceLanguage}" is the source language and must not also be in languages`)
		}
		for (const lang of Object.keys(clone.i18n.labels || {})) {
			if (!declared.has(lang)) {
				errors.push(`i18n/labels/${lang}: language "${lang}" is not declared in i18n.languages`)
			}
		}
	}

	// 1. pages[].id uniqueness
	if (Array.isArray(clone.pages)) {
		const seenIds = new Set()
		clone.pages.forEach((page, index) => {
			if (page && typeof page.id === 'string') {
				if (seenIds.has(page.id)) {
					errors.push(`pages[${index}]/id: "${page.id}" must be unique within pages[]`)
				} else {
					seenIds.add(page.id)
				}
			}
			if (page) {
				validatePageRedirectByState(page, index, clone.pages, errors)
			}
		})
	}

	// 1a. connectors[] (REQ-DIC-002): name the entry by its id when a required field is missing; ids are unique.
	if (Array.isArray(clone.connectors)) {
		const required = CONNECTOR_REQUIRED_FIELDS
		const seenConnectorIds = new Set()
		clone.connectors.forEach((entry, index) => {
			if (!entry || typeof entry !== 'object') {
				return
			}
			const name = typeof entry.id === 'string' && entry.id !== '' ? entry.id : String(index)
			for (const field of required) {
				if (!(field in entry)) {
					errors.push(`connectors[${name}]: missing required field "${field}"`)
				}
			}
			if (typeof entry.id === 'string') {
				if (seenConnectorIds.has(entry.id)) {
					errors.push(`connectors[${index}]/id: "${entry.id}" must be unique within connectors[]`)
				} else {
					seenConnectorIds.add(entry.id)
				}
			}
		})
	}

	// 1b. Entity-scaffold templating (manifest-entity-scaffold-templating):
	//     pageTemplates[].id uniqueness + pageInstances[].templateRef resolves.
	//     Cheap early feedback so a dangling ref is caught at validation time,
	//     not only when the expander runs. No-op for a manifest without
	//     templating (the fleet corpus), so it can't break the regression.
	if (Array.isArray(clone.pageTemplates) || Array.isArray(clone.pageInstances)) {
		const templateIds = new Set()
		const libraryIds = new Set(Object.keys(LIBRARY_PAGE_TEMPLATES))
		if (Array.isArray(clone.pageTemplates)) {
			clone.pageTemplates.forEach((tpl, index) => {
				if (!tpl || typeof tpl.id !== 'string') {
					return
				}
				if (templateIds.has(tpl.id)) {
					errors.push(`pageTemplates[${index}]/id: "${tpl.id}" must be unique within pageTemplates[]`)
				} else {
					templateIds.add(tpl.id)
				}
			})
		}
		if (Array.isArray(clone.pageInstances)) {
			clone.pageInstances.forEach((inst, index) => {
				if (!inst || typeof inst.templateRef !== 'string') {
					return
				}
				if (!templateIds.has(inst.templateRef) && !libraryIds.has(inst.templateRef)) {
					errors.push(`pageInstances[${index}]/templateRef: "${inst.templateRef}" references no pageTemplates[] entry`)
				}
			})
		}
	}

	// 2. gridX + gridWidth <= 12 for widget entries (sidebar already
	//    constrained to gridWidth:1 by schema, so the sum is always ≤12 for
	//    sidebar; we still run the arithmetic check for clarity).
	if (Array.isArray(clone.pages)) {
		clone.pages.forEach((page, pIndex) => {
			if (!page || !Array.isArray(page.widgets)) {
				return
			}
			page.widgets.forEach((widget, wIndex) => {
				if (!widget) {
					return
				}
				const gx = widget.gridX
				const gw = widget.gridWidth
				if (typeof gx === 'number' && typeof gw === 'number') {
					const resolved = resolveSlotColumns(widget.slot, isPlainObject(page.config) ? page.config.slotColumns : null)
					if (gx + gw > resolved) {
						errors.push(`pages[${pIndex}]/widgets[${wIndex}]: Widget '${widget.widgetKey}' in slot '${widget.slot}': gridX (${gx}) + gridWidth (${gw}) exceeds ${resolved}`)
					}
				}
			})
		})
	}

	// 2a. Maker code (sandboxed-code-frame D1): `config.code` only on a custom
	//     page without `component`; a `code` block only on `widgetKey:
	//     "code-frame"`, which then carries the block and an `id` the host serves
	//     it by. (`code` is the QR / barcode widget of scan-and-generate-codes.)
	if (Array.isArray(clone.pages)) {
		clone.pages.forEach((page, pIndex) => {
			if (!page || typeof page !== 'object') {
				return
			}
			const config = isPlainObject(page.config) ? page.config : null
			if (config && config.code !== undefined) {
				if (page.type !== 'custom') {
					errors.push(`pages[${pIndex}]/config/code: page "${page.id}" is type "${page.type}"; code runs only on a custom page`)
				} else if (page.component !== undefined) {
					errors.push(`pages[${pIndex}]/config/code: page "${page.id}" declares both component and code; choose one`)
				}
			}
			// An expression column computes its value in the evaluator frame: the
			// expression is text, never anything else.
			if (config && Array.isArray(config.columns)) {
				config.columns.forEach((column, cIndex) => {
					if (isPlainObject(column) && column.expression !== undefined && (typeof column.expression !== 'string' || column.expression.trim() === '')) {
						errors.push(`pages[${pIndex}]/config/columns[${cIndex}]/expression: column "${column.key || cIndex}" on page "${page.id}" needs its expression as non-empty text`)
					}
					// A computed column names one of the compute kinds.
					if (isPlainObject(column) && column.compute !== undefined && (!isPlainObject(column.compute) || !COMPUTE_KINDS.includes(column.compute.kind))) {
						errors.push(`pages[${pIndex}]/config/columns[${cIndex}]/compute: column "${column.key || cIndex}" on page "${page.id}" needs a compute with kind one of ${COMPUTE_KINDS.join(', ')}`)
					}
				})
			}
			const lists = [['widgets', page.widgets], ['config/widgets', config && config.widgets]]
			for (const [where, list] of lists) {
				if (!Array.isArray(list)) {
					continue
				}
				list.forEach((widget, wIndex) => {
					if (!isPlainObject(widget)) {
						return
					}
					const here = `pages[${pIndex}]/${where}[${wIndex}]`
					if (widget.code !== undefined && widget.widgetKey !== 'code-frame') {
						errors.push(`${here}/code: widget "${widget.id || widget.widgetKey}" on page "${page.id}" is widgetKey "${widget.widgetKey}"; a code block needs widgetKey "code-frame"`)
					}
					if (widget.widgetKey === 'code-frame') {
						if (typeof widget.id !== 'string' || widget.id === '') {
							errors.push(`${here}/id: the code widget on page "${page.id}" needs an id, so the host can serve its document by name`)
						}
						if (!isPlainObject(widget.code)) {
							errors.push(`${here}/code: the code widget on page "${page.id}" needs a code block`)
						}
					}
				})
			}
		})
	}

	// 2b. `ncDashboard` widget ids are unique across the WHOLE manifest.
	//     The schema can require the id but not compare two pages, and the
	//     page is the wrong scope anyway: Nextcloud keys each user's chosen
	//     dashboard widgets per APP, so two pages both declaring id 'recent'
	//     derive one panel and the second silently replaces the first in a
	//     namespace no migration of this app can reach.
	if (Array.isArray(clone.pages)) {
		const seenDashboardIds = new Map()
		clone.pages.forEach((page, pIndex) => {
			if (!page || !Array.isArray(page.widgets)) {
				return
			}
			page.widgets.forEach((widget, wIndex) => {
				if (!widget || !isPlainObject(widget.ncDashboard) || typeof widget.id !== 'string') {
					return
				}
				const here = `pages[${pIndex}]/widgets[${wIndex}]`
				const first = seenDashboardIds.get(widget.id)
				if (first) {
					errors.push(`${here}/id: "${widget.id}" already publishes to the Nextcloud dashboard at ${first} — an ncDashboard id must be unique across the whole manifest`)
				} else {
					seenDashboardIds.set(widget.id, here)
				}
			})
		})
	}

	// 3. Single-12×12-custom-widget dashboard rule (ADR-036 Decision 1 /
	//    manifest-v2 spec). A `type: "dashboard"` page with exactly one
	//    widget that fills the body grid AND references a custom registry
	//    component is always a custom page in disguise — the wrapping
	//    `CnDashboardPage` adds visible nesting on top of the custom view.
	//    Counts widgets across ALL slots (a sidebar widget makes it
	//    multi-widget). Every key the library renders itself is exempt —
	//    those are legitimate full-page library widgets. The exempt set is
	//    `LIBRARY_WIDGET_KEYS` (utils/libraryWidgetKeys.js), deliberately
	//    not restated here: a second copy of a list is how the first one
	//    went stale.
	if (Array.isArray(clone.pages)) {
		clone.pages.forEach((page, pIndex) => {
			if (!page || page.type !== 'dashboard') {
				return
			}
			if (!Array.isArray(page.widgets) || page.widgets.length !== 1) {
				return
			}
			const widget = page.widgets[0]
			if (!widget) {
				return
			}
			// Normalise omitted grid coords against the body-slot defaults
			// (gridX/Y → 0, gridWidth/Height → 12) so authors cannot
			// circumvent the rule by omitting fields. Required-field
			// validation upstream means this is mostly defensive, but
			// keeps the rule correct under future schema relaxations.
			const slot = widget.slot
			const gx = typeof widget.gridX === 'number' ? widget.gridX : 0
			const gy = typeof widget.gridY === 'number' ? widget.gridY : 0
			const gw = typeof widget.gridWidth === 'number' ? widget.gridWidth : 12
			const gh = typeof widget.gridHeight === 'number' ? widget.gridHeight : 12
			if (slot !== 'body' || gx !== 0 || gy !== 0 || gw !== 12 || gh !== 12) {
				return
			}
			const widgetKey = typeof widget.widgetKey === 'string' ? widget.widgetKey : ''
			if (!widgetKey || LIBRARY_BUILT_IN_WIDGET_KEYS.has(widgetKey)) {
				return
			}
			const pageId = typeof page.id === 'string' ? page.id : `[${pIndex}]`
			errors.push(`pages[${pageId}]/widgets[0]: pages[${pageId}] is type:"dashboard" with a single 12×12 custom widget — this is always a custom page in disguise.\n`
				+ 'Valid alternatives:\n'
				+ `  (a) declare as type:"custom" with component:"${widgetKey}" and register the component with kind:"page"\n`
				+ '  (b) split into N>1 widgets if this is genuinely a multi-widget dashboard\n'
				+ 'See ADR-036 Decision 1 (single-widget dashboard anti-pattern).')
		})
	}

	// 3a. Optional widget-id uniqueness within a page. The id is the delta
	//     merge key, so duplicates would make a patch ambiguous.
	if (Array.isArray(clone.pages)) {
		clone.pages.forEach((page, pIndex) => {
			if (!page || !Array.isArray(page.widgets)) {
				return
			}
			const seen = new Set()
			page.widgets.forEach((widget, wIndex) => {
				if (!widget || typeof widget.id !== 'string') {
					return
				}
				if (seen.has(widget.id)) {
					errors.push(`pages[${pIndex}]/widgets[${wIndex}]/id: "${widget.id}" must be unique within the page's widgets[]`)
				} else {
					seen.add(widget.id)
				}
			})
		})
	}

	// 3b. Delta-only artefacts must not appear in a full (non-delta) manifest.
	//     $op / __order are markers consumed by mergeManifestDelta; their
	//     presence means a delta was loaded as a manifest. (props subtrees
	//     are free-form user data and are not scanned.)
	(function walkReserved(node, path) {
		if (Array.isArray(node)) {
			node.forEach((v, i) => walkReserved(v, `${path}[${i}]`))
			return
		}
		if (!isPlainObject(node)) {
			return
		}
		for (const k of Object.keys(node)) {
			if (k === '$op' || k === '__order') {
				errors.push(`${path || ''}/${k}: reserved delta marker "${k}" is not allowed in a manifest (only inside a delta payload consumed by mergeManifestDelta)`)
			}
			if (k === 'props') {
				continue
			}
			walkReserved(node[k], `${path}/${k}`)
		}
	})(clone, '')

	// 3c. Optional per-page config.slotColumns override shape (slot →
	//     positive integer). A wrong shape silently falls back to defaults
	//     at render time, so flag it here.
	if (Array.isArray(clone.pages)) {
		clone.pages.forEach((page, pIndex) => {
			const sc = isPlainObject(page && page.config) ? page.config.slotColumns : undefined
			if (sc === undefined) {
				return
			}
			if (!isPlainObject(sc)) {
				errors.push(`pages[${pIndex}]/config/slotColumns: must be an object mapping slot name to a positive integer`)
				return
			}
			for (const [slotName, value] of Object.entries(sc)) {
				if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
					errors.push(`pages[${pIndex}]/config/slotColumns/${slotName}: must be a positive integer`)
				}
			}
		})
	}

	// 3d. stats-block dataSource | entries mutual exclusion. A multi-entry
	//     stats-block (`props.entries[]`) declares one source PER entry, so a
	//     widget-level `dataSource` (entry-level or `props.dataSource`) at the
	//     same time is ambiguous — exactly one of the two forms is allowed.
	//     Cross-field rule → post-schema check (clear message), matching the
	//     gridX+gridWidth precedent. A stats-block with NEITHER is left to the
	//     component (CnStatsBlockWidget flags it at mount time) because the
	//     in-app widget editor legitimately creates not-yet-configured widgets.
	if (Array.isArray(clone.pages)) {
		clone.pages.forEach((page, pIndex) => {
			if (!page || !Array.isArray(page.widgets)) {
				return
			}
			page.widgets.forEach((widget, wIndex) => {
				if (!widget || widget.widgetKey !== 'stats-block') {
					return
				}
				const props = isPlainObject(widget.props) ? widget.props : {}
				const hasEntries = Array.isArray(props.entries) && props.entries.length > 0
				const hasDataSource = (widget.dataSource !== undefined && widget.dataSource !== null)
					|| (props.dataSource !== undefined && props.dataSource !== null)
				if (hasEntries && hasDataSource) {
					errors.push(`pages[${pIndex}]/widgets[${wIndex}]: stats-block widget declares BOTH a dataSource and props.entries[] — exactly one of the two source forms is allowed (single-KPI dataSource OR multi-entry entries[])`)
				}
			})
		})
	}

	// 3e. endpointSource mutual exclusion (Wave 2, nextcloud-vue#91). Every
	//     endpoint-capable widget binds to exactly ONE data source: the stat /
	//     delta KPI tiles to `content.source` OR `content.endpointSource`, the
	//     chart to `dataSource` OR `props.endpointSource`, the object-table to
	//     `props.source` OR `props.endpointSource`. Cross-field rule →
	//     post-schema check (clear message), matching the stats-block 3d
	//     precedent. An OpenRegister source only counts when it is MEANINGFULLY
	//     configured (register+schema, an endpoint kind, or a url) — the
	//     in-app widget editor seeds stat/delta content with an EMPTY
	//     `source: { register: '', schema: '', … }` blob, which must not trip
	//     the rule when an endpointSource is added. Covers BOTH placements:
	//     the v2 pages[].widgets[] grid (content under props.content) and the
	//     legacy pages[].config.widgets[] dashboard catalog (content under
	//     widget.content, chart inputs under widget.props).
	const _hasConfiguredOrSource = (source) => isPlainObject(source) && (
		(typeof source.register === 'string' && source.register !== ''
			&& typeof source.schema === 'string' && source.schema !== '')
		|| source.kind === 'endpoint'
		|| typeof source.url === 'string'
	)
	const _hasEndpointSource = (es) => isPlainObject(es)
	// Shared with the v1 path — see `validateChartBaseline`.
	const _checkChartBaseline = (bag, path) => validateChartBaseline(bag, path, errors)
	const _checkKpiContent = (content, path) => {
		if (!isPlainObject(content)) {
			return
		}
		if (_hasConfiguredOrSource(content.source) && _hasEndpointSource(content.endpointSource)) {
			errors.push(`${path}: widget content declares BOTH a source and an endpointSource — exactly one of the two data bindings is allowed (OpenRegister source OR endpointSource)`)
		}
	}
	if (Array.isArray(clone.pages)) {
		clone.pages.forEach((page, pIndex) => {
			if (!page) {
				return
			}
			// v2 grid placement: pages[].widgets[]
			if (Array.isArray(page.widgets)) {
				page.widgets.forEach((widget, wIndex) => {
					if (!widget) {
						return
					}
					const props = isPlainObject(widget.props) ? widget.props : {}
					if (widget.widgetKey === 'stat' || widget.widgetKey === 'delta') {
						_checkKpiContent(props.content, `pages[${pIndex}]/widgets[${wIndex}]`)
					}
					if (widget.widgetKey === 'chart') {
						const hasDataSource = (widget.dataSource !== undefined && widget.dataSource !== null)
							|| (props.dataSource !== undefined && props.dataSource !== null)
						if (hasDataSource && _hasEndpointSource(props.endpointSource)) {
							errors.push(`pages[${pIndex}]/widgets[${wIndex}]: chart widget declares BOTH a dataSource and props.endpointSource — exactly one of the two data bindings is allowed`)
						}
						// Both bags, in the same precedence CnDashboardPage's
						// getChartProps reads them: `content` (in-app editor) then `props`.
						_checkChartBaseline(props.content, `pages[${pIndex}]/widgets[${wIndex}]/props/content`)
						_checkChartBaseline(props, `pages[${pIndex}]/widgets[${wIndex}]/props`)
					}
					if (widget.widgetKey === 'object-table') {
						if (_hasConfiguredOrSource(props.source) && _hasEndpointSource(props.endpointSource)) {
							errors.push(`pages[${pIndex}]/widgets[${wIndex}]: object-table widget declares BOTH a props.source and a props.endpointSource — exactly one of the two data bindings is allowed`)
						}
					}
				})
			}
			// Legacy dashboard catalog placement: pages[].config.widgets[]
			const legacy = page.config && Array.isArray(page.config.widgets) ? page.config.widgets : null
			if (legacy) {
				legacy.forEach((def, wIndex) => {
					if (!def) {
						return
					}
					if (def.type === 'stat' || def.type === 'delta') {
						_checkKpiContent(def.content, `pages[${pIndex}]/config/widgets[${wIndex}]`)
					}
					if (def.type === 'chart') {
						const props = isPlainObject(def.props) ? def.props : {}
						const hasDataSource = (def.dataSource !== undefined && def.dataSource !== null)
							|| (props.dataSource !== undefined && props.dataSource !== null)
						if (hasDataSource && _hasEndpointSource(props.endpointSource)) {
							errors.push(`pages[${pIndex}]/config/widgets[${wIndex}]: chart widget declares BOTH a dataSource and props.endpointSource — exactly one of the two data bindings is allowed`)
						}
						_checkChartBaseline(def.content, `pages[${pIndex}]/config/widgets[${wIndex}]/content`)
						_checkChartBaseline(props, `pages[${pIndex}]/config/widgets[${wIndex}]/props`)
					}
				})
			}
		})
	}

	// 4. @resolve: sentinel rejection on registry-key paths
	const _v2Sentinel = /^@resolve:[a-z][a-z0-9_-]*$/
	if (typeof clone.version === 'string' && _v2Sentinel.test(clone.version)) {
		errors.push('/version must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)')
	}
	if (Array.isArray(clone.dependencies)) {
		clone.dependencies.forEach((dep, index) => {
			// String (HARD) or { id, required?, name? } (required:false = SOFT).
			const id = typeof dep === 'string' ? dep : (dep && typeof dep === 'object' ? dep.id : null)
			if (typeof id === 'string' && _v2Sentinel.test(id)) {
				errors.push(`/dependencies/${index} must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
			}
		})
	}
	if (Array.isArray(clone.menu)) {
		clone.menu.forEach((item, index) => {
			if (!item) {
				return
			}
			if (typeof item.id === 'string' && _v2Sentinel.test(item.id)) {
				errors.push(`/menu/${index}/id must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
			}
			if (typeof item.route === 'string' && _v2Sentinel.test(item.route)) {
				errors.push(`/menu/${index}/route must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
			}
		})
	}
	if (Array.isArray(clone.pages)) {
		clone.pages.forEach((page, index) => {
			if (!page) {
				return
			}
			const _isS = (v) => typeof v === 'string' && _v2Sentinel.test(v)
			if (_isS(page.id)) {
				errors.push(`/pages/${index}/id must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
			}
			if (_isS(page.route)) {
				errors.push(`/pages/${index}/route must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
			}
			if (_isS(page.component)) {
				errors.push(`/pages/${index}/component must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
			}
			if (_isS(page.headerComponent)) {
				errors.push(`/pages/${index}/headerComponent must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
			}
			if (_isS(page.actionsComponent)) {
				errors.push(`/pages/${index}/actionsComponent must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
			}
			if (page.slots && typeof page.slots === 'object') {
				for (const [slotName, slotValue] of Object.entries(page.slots)) {
					if (_isS(slotValue)) {
						errors.push(`/pages/${index}/slots/${slotName} must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
					}
				}
			}
		})
	}

	// 5. Detail `config.sidebarTabs[]` SHAPE validation (id/label
	//    presence + id uniqueness) the JSON schema can't fully express.
	//    Only fires when `sidebarTabs` is present — in v2 it usually
	//    is NOT: the `liftSidebarTabWidgets` migration strips it,
	//    lifting each tab's widgets to `slot:"sidebar"` + a
	//    self-declaring `tabGroup`. So the v1 `tabGroup → sidebarTabs[].id`
	//    cross-reference is deliberately NOT run for v2 — an
	//    undeclared `tabGroup` is the designed post-lift state, not an
	//    orphan. (Wiki register/schema is likewise not enforced — wiki
	//    content comes from the xwiki leaf integration; see
	//    ConductionNL/nextcloud-vue#445.)
	if (Array.isArray(clone.pages)) {
		clone.pages.forEach((page, index) => {
			if (!page || page.type !== 'detail') {
				return
			}
			const cfg = isPlainObject(page.config) ? page.config : null
			const pathSlash = `/pages/${index}/config`
			const pathBracket = `pages[${index}].config`
			validateDetailSidebarTabs(cfg, pathSlash, pathBracket, errors)
		})
	}

	// 6. Dashboard custom-widget slot wiring (CnDashboardPage /
	//    CnPageRenderer). A `type:"dashboard"` page wires each
	//    `type:"custom"` widget in `config.widgets[]` to a registry
	//    component through the PAGE-TOP-LEVEL `slots` map
	//    (`{ "widget-<id>": "<ComponentName>" }`), which CnPageRenderer
	//    reads as `page.slots` and turns into the `#widget-<id>` scoped
	//    slots CnDashboardPage consumes. Two ways to get this wrong — both
	//    pass JSON-schema validation (config is additionalProperties:true)
	//    yet render every affected widget as the `unavailableLabel`
	//    ("Widget not available") at runtime:
	//      (a) the slots map nested under `config` (config.slots) — never
	//          read by the renderer; must be a sibling of `config`.
	//      (b) a custom widget with no slots entry at all.
	//    Built-in widget types (stats-block, chart, tile, integration, …)
	//    render via their own paths and need no slots entry, so only
	//    `type:"custom"` is checked. Observed 2026-06-13 on
	//    decidesk-dashboard-v2-layout: the slots map shipped under config,
	//    so 9 of 11 widgets rendered the unavailable placeholder while
	//    gate-22 (schema-only) reported the manifest clean.
	if (Array.isArray(clone.pages)) {
		clone.pages.forEach((page, pIndex) => {
			if (!page || page.type !== 'dashboard') {
				return
			}
			const config = isPlainObject(page.config) ? page.config : null
			if (!config || !Array.isArray(config.widgets)) {
				return
			}
			const pageId = typeof page.id === 'string' ? page.id : `[${pIndex}]`
			const topSlots = isPlainObject(page.slots) ? page.slots : {}
			const configSlots = isPlainObject(config.slots) ? config.slots : null

			// (a) slots map misplaced under config
			if (configSlots) {
				errors.push(`pages[${pageId}]/config/slots: the dashboard widget slots map must be at the page top level (pages[${pIndex}]/slots, a sibling of "config"), not under "config". `
					+ 'CnPageRenderer reads page.slots; a slots map under config is never wired, so every custom widget renders the unavailable placeholder. '
					+ 'Move "slots" up one level to sit beside "config".')
			}

			// (b) each custom widget needs a top-level slots entry
			config.widgets.forEach((widget, wIndex) => {
				if (!widget || widget.type !== 'custom') {
					return
				}
				const id = typeof widget.id === 'string' ? widget.id : null
				if (!id) {
					return
				}
				const slotKey = `widget-${id}`
				const wiredTop = typeof topSlots[slotKey] === 'string' && topSlots[slotKey].length > 0
				// If it is (only) under config.slots, (a) already named the
				// real fix — don't double-report the same widget.
				const underConfig = configSlots && typeof configSlots[slotKey] === 'string'
				if (!wiredTop && !underConfig) {
					errors.push(`pages[${pageId}]/config/widgets[${wIndex}]: custom widget "${id}" has no slot-component mapping at pages[${pIndex}]/slots["${slotKey}"]. `
						+ `It will render the unavailable placeholder. Add "${slotKey}": "<ComponentName>" to the page-top-level slots map, or use a built-in widget type.`)
				}
			})
		})
	}

	// 7. Form logic (manifest-form-logic): cross-shape rules over
	//    `type: "form"` pages' `config.steps[]` / `config.fields[].visibleWhen`
	//    / `config.fields[].validation` that JSON Schema cannot express —
	//    step id uniqueness, step→field key reference integrity, complete
	//    step/field partition, min<=max, pattern compilability,
	//    type-inapplicable rules, and LOCAL visibleWhen field-ref resolution.
	//    The v2 path does not call validateTypeConfig(); the v1 `form`
	//    branch is untouched.
	if (Array.isArray(clone.pages)) {
		clone.pages.forEach((page, pIndex) => {
			if (!page || page.type !== 'form') {
				return
			}
			const config = isPlainObject(page.config) ? page.config : null
			if (!config) {
				return
			}
			const pathBase = `/pages/${pIndex}/config`

			validateSmartPaste(config, pathBase, errors)
			validateFormRecordEndpoint(config, pathBase, errors)
			validateFormOptionsEndpoint(config, pathBase, errors)

			const fieldList = Array.isArray(config.fields) ? config.fields : []
			const declaredKeys = new Set(fieldList
				.filter((f) => f && typeof f.key === 'string')
				.map((f) => f.key))
			// steps[] cross-shape rules
			if (Array.isArray(config.steps)) {
				const seenStepIds = new Set()
				const assignmentCount = new Map()
				config.steps.forEach((step, sIndex) => {
					if (!step) {
						return
					}
					if (typeof step.id === 'string') {
						if (seenStepIds.has(step.id)) {
							errors.push(`${pathBase}/steps[${sIndex}]/id: duplicate step id "${step.id}" — step ids must be unique within the page`)
						}
						seenStepIds.add(step.id)
					}
					if (Array.isArray(step.fields)) {
						step.fields.forEach((key, fIndex) => {
							if (typeof key !== 'string' || !declaredKeys.has(key)) {
								errors.push(`${pathBase}/steps[${sIndex}]/fields[${fIndex}]: "${key}" does not match any declared config.fields[].key`)
								return
							}
							assignmentCount.set(key, (assignmentCount.get(key) || 0) + 1)
						})
					}
				})

				// Complete partition: every declared field key MUST appear in
				// exactly one step.
				const unassigned = []
				const duplicated = []
				declaredKeys.forEach((key) => {
					const count = assignmentCount.get(key) || 0
					if (count === 0) {
						unassigned.push(key)
					} else if (count > 1) {
						duplicated.push(key)
					}
				})
				if (unassigned.length > 0) {
					errors.push(`${pathBase}/steps: field key(s) ${unassigned.map((k) => `"${k}"`).join(', ')} are not assigned to any step — every declared field must appear in exactly one step when steps is present`)
				}
				if (duplicated.length > 0) {
					errors.push(`${pathBase}/steps: field key(s) ${duplicated.map((k) => `"${k}"`).join(', ')} are assigned to more than one step — every declared field must appear in exactly one step`)
				}
			}

			// fields[].validation / fields[].visibleWhen cross-shape rules
			fieldList.forEach((field, fIndex) => {
				if (!field || typeof field !== 'object') {
					return
				}
				const fieldPath = `${pathBase}/fields[${fIndex}]`
				const fieldType = field.type

				const validation = isPlainObject(field.validation) ? field.validation : null
				if (validation) {
					if (typeof validation.min === 'number' && typeof validation.max === 'number' && validation.min > validation.max) {
						errors.push(`${fieldPath}/validation: min (${validation.min}) must be <= max (${validation.max})`)
					}
					if (typeof validation.pattern === 'string') {
						try {
							new RegExp(validation.pattern)
						} catch (e) {
							errors.push(`${fieldPath}/validation/pattern: "${validation.pattern}" does not compile as a regular expression (${e.message})`)
						}
						if (fieldType !== 'string' && fieldType !== 'password') {
							errors.push(`${fieldPath}/validation/pattern: pattern only applies to string/password fields, not "${fieldType}"`)
						}
					}
					const boundsApplicable = fieldType === 'string' || fieldType === 'password' || fieldType === 'number'
					if (!boundsApplicable) {
						if (typeof validation.min === 'number') {
							errors.push(`${fieldPath}/validation/min: min only applies to string/password/number fields, not "${fieldType}"`)
						}
						if (typeof validation.max === 'number') {
							errors.push(`${fieldPath}/validation/max: max only applies to string/password/number fields, not "${fieldType}"`)
						}
					}
				}

				// form-page-field-logic: a consent gate is a tick box; a gate on any other type could never be satisfied.
				if (field.gate === true && fieldType !== 'boolean') {
					errors.push(`${fieldPath}/gate: a consent gate must be a boolean field, not "${fieldType}"`)
				}

				const visibleWhen = isPlainObject(field.visibleWhen) ? field.visibleWhen : null
				if (visibleWhen && !visibleWhen.endpoint && !visibleWhen.source && typeof visibleWhen.field === 'string') {
					const firstSegment = visibleWhen.field.split('.')[0]
					if (!declaredKeys.has(firstSegment)) {
						errors.push(`${fieldPath}/visibleWhen/field: "${firstSegment}" does not match any declared config.fields[].key`)
					}
				}
			})
		})
	}

	// N. A files browser's `columns` may name a built-in or declare its own.
	//    A string naming no built-in is refused here, with the page and the
	//    name in the message: dropping it silently would look like a column
	//    that failed to load rather than a name that does not exist.
	if (Array.isArray(clone.pages)) {
		const builtIns = Object.keys(BUILT_IN_FILE_COLUMNS)
		clone.pages.forEach((page, pIndex) => {
			if (!page || page.type !== 'files' || !isPlainObject(page.config) || !Array.isArray(page.config.columns)) {
				return
			}
			const pageId = typeof page.id === 'string' && page.id !== '' ? page.id : `pages[${pIndex}]`
			page.config.columns.forEach((entry, cIndex) => {
				const at = `pages[${pIndex}]/config/columns/${cIndex}`
				if (typeof entry === 'string') {
					if (!builtIns.includes(entry)) {
						errors.push(`${at}: "${pageId}" names no built-in column "${entry}". The built-ins are ${builtIns.join(', ')}; declare an object with key, label and source for anything else`)
					}
					return
				}
				if (!isPlainObject(entry) || typeof entry.key !== 'string' || entry.key === '') {
					errors.push(`${at}: "${pageId}" has a column that is neither a built-in name nor an object with a key`)
					return
				}
				if (entry.source !== undefined && !['node', 'attribute', 'row'].includes(entry.source)) {
					errors.push(`${at}/source: "${pageId}" column "${entry.key}" has source "${entry.source}"; it must be node, attribute or row`)
				}
				if (entry.source === 'attribute' && (typeof entry.attribute !== 'string' || entry.attribute === '')) {
					errors.push(`${at}/attribute: "${pageId}" column "${entry.key}" reads a DAV property but names none`)
				}
			})
		})
	}

	// Device fields (form-signature-audio-location-fields): `signature`,
	//    `audio` and `location` belong on form pages, with their options
	//    checked; a settings page saves to app config and refuses them.
	if (Array.isArray(clone.pages)) {
		clone.pages.forEach((page, pIndex) => {
			const config = page && isPlainObject(page.config) ? page.config : null
			if (!config) {
				return
			}
			if (page.type === 'form' && Array.isArray(config.fields)) {
				config.fields.forEach((field, fIndex) => {
					if (isPlainObject(field)) {
						validateDeviceField(field, `pages[${pIndex}]/config/fields/${fIndex}`, errors)
					}
				})
			}
			if (page.type === 'settings' && Array.isArray(config.sections)) {
				config.sections.forEach((section, sIndex) => {
					(isPlainObject(section) && Array.isArray(section.fields) ? section.fields : []).forEach((field, fIndex) => {
						if (isPlainObject(field) && DEVICE_FIELD_TYPES.includes(field.type)) {
							errors.push(`pages[${pIndex}]/config/sections/${sIndex}/fields/${fIndex}/type: ${field.type} is a form-page field; a settings page cannot hold it`)
						}
					})
				})
			}
		})
	}

	// N. A `folderSidebar` scope may narrow and reorder the page's columns, not
	//    add to them. `config.columns` is the page's declaration of which
	//    columns it HAS; a scope entry decides which of them it shows. So a
	//    scope naming a key the page does not declare is refused here, rather
	//    than silently dropped at render time — a scope written before a column
	//    was taken out of the page would otherwise look like it still worked.
	//    A page declaring no columns derives them from its schema at runtime,
	//    which this validator cannot see, so there is nothing to measure a
	//    scope against and the check stays silent instead of guessing.
	if (Array.isArray(clone.pages)) {
		clone.pages.forEach((page, pIndex) => {
			const config = page && isPlainObject(page.config) ? page.config : null
			const sidebar = config && isPlainObject(config.folderSidebar) ? config.folderSidebar : null
			if (!sidebar || !Array.isArray(sidebar.folders) || !Array.isArray(config.columns) || config.columns.length === 0) {
				return
			}
			const declaredKeyList = config.columns
				.map((col) => (typeof col === 'string' ? col : (col && typeof col.key === 'string' ? col.key : '')))
				.filter((key) => key !== '')
			const declared = new Set(declaredKeyList)
			sidebar.folders.forEach((scope, sIndex) => {
				if (!isPlainObject(scope) || !Array.isArray(scope.columns)) {
					return
				}
				const scopeId = typeof scope.id === 'string' && scope.id !== '' ? scope.id : `folders[${sIndex}]`
				scope.columns.forEach((col, cIndex) => {
					const key = typeof col === 'string' ? col : (col && typeof col.key === 'string' ? col.key : '')
					if (key !== '' && !declared.has(key)) {
						errors.push(`pages[${pIndex}]/config/folderSidebar/folders/${sIndex}/columns/${cIndex}: scope "${scopeId}" names column "${key}", which pages[${pIndex}].config.columns does not declare`)
					}
				})
			})
		})
	}

	// 8. The `offline` block (manifest-offline-block D1, D2): a take-along
	//     entry without a register must leave exactly one register to take,
	//     and every offline form is a form page that writes to a register and
	//     schema through the object API (the queue replays nothing else).
	if (isPlainObject(clone.offline)) {
		validateOfflineBlock(clone, errors)
	}

	// 9. A local tab condition names a property of the page schema, when the caller supplies the schemas.
	if (isPlainObject(options.schemas) && Array.isArray(clone.pages)) {
		clone.pages.forEach((page, pIndex) => {
			validateTabConditionFields(page, pIndex, options.schemas, errors)
		})
	}

	// --- Post-schema warnings (never affect `valid`) ---
	const warnings = []

	// W1. Row action placement on an index page: a placeholder whose built-in the manifest turns off, and the built-in Delete placed before other row actions.
	//     An entitySource page is skipped: its built-in defaults depend on the source at runtime.
	if (Array.isArray(clone.pages)) {
		clone.pages.forEach((page, pIndex) => {
			const config = page && page.type === 'index' && isPlainObject(page.config) ? page.config : null
			if (!config || !Array.isArray(config.actions) || typeof config.entitySource === 'string') {
				return
			}
			const resolved = resolveRowActions(config.actions, indexPageBuiltinStubs(config))
			for (const warning of resolved.warnings) {
				if (warning.code === 'disabled-placeholder') {
					warnings.push(`pages[${pIndex}]/config/actions: ${warning.message}`)
				}
			}
			if (resolved.deleteNotLast) {
				warnings.push(`pages[${pIndex}]/config/actions: "builtin:delete" is not the last row action in the rendered order (enabled built-ins the array does not place are appended after it); Delete is normally last`)
			}
		})
	}

	// W2. Two grid items of one page `layout` or `band` sharing an id. The grid keys
	//     its cells and finds their GridStack nodes by id, so the two swap places
	//     (hermiq AgentDetail: a cell shown late was drawn over another card).
	if (Array.isArray(clone.pages)) {
		clone.pages.forEach((page, pIndex) => {
			const config = page && isPlainObject(page.config) ? page.config : null
			for (const key of ['layout', 'band']) {
				if (!config || !Array.isArray(config[key])) {
					continue
				}
				const seen = new Set()
				const reported = new Set()
				for (const item of config[key]) {
					if (!isPlainObject(item) || item.id === undefined || item.id === null) {
						continue
					}
					const id = String(item.id)
					if (seen.has(id) && !reported.has(id)) {
						reported.add(id)
						warnings.push(`pages[${pIndex}]/config/${key}: id "${id}" is used by more than one item; give every grid item its own id, or the grid swaps their places`)
					}
					seen.add(id)
				}
			}
		})
	}

	return { valid: errors.length === 0, errors, warnings }
}

/**
 * The post-schema checks of the `offline` block (manifest-offline-block D1, D2).
 *
 * @spec openspec/specs/manifest-offline/spec.md#requirement-the-manifest-declares-what-goes-offline
 * @param {object} manifest The (cloned) manifest.
 * @param {string[]} errors Collected errors, appended to.
 * @return {void}
 */
function validateOfflineBlock(manifest, errors) {
	const offline = manifest.offline
	if (Array.isArray(offline.takeAlong)) {
		const bound = registersBySchema(manifest)
		offline.takeAlong.forEach((entry, index) => {
			if (!isPlainObject(entry) || typeof entry.schema !== 'string' || (typeof entry.register === 'string' && entry.register !== '')) {
				return
			}
			const registers = bound.get(entry.schema)
			const count = registers ? registers.size : 0
			if (count === 0) {
				errors.push(`offline/takeAlong[${index}]/register: no page binds schema "${entry.schema}", so name the register to take it along from`)
			} else if (count > 1) {
				errors.push(`offline/takeAlong[${index}]/register: pages bind schema "${entry.schema}" in ${count} registers (${[...registers].join(', ')}), so name the register to take it along from`)
			}
		})
	}
	if (Array.isArray(offline.forms)) {
		const pages = Array.isArray(manifest.pages) ? manifest.pages : []
		offline.forms.forEach((id, index) => {
			if (typeof id !== 'string') {
				return
			}
			const page = pages.find((p) => isPlainObject(p) && p.id === id)
			if (!page || page.type !== 'form') {
				errors.push(`offline/forms[${index}]: "${id}" is not a type: form page`)
				return
			}
			const problem = offlineFormProblem(page)
			if (problem !== null) {
				errors.push(`offline/forms[${index}]: page "${id}" ${problem}; an offline form writes to a register and schema`)
			}
		})
	}
}

/**
 * The built-in row actions an index page enables, as `{ id, builtin, label }` stubs in default order.
 * They are read from its config the way CnPageRenderer derives the show*Action props: an explicit `config.show*Action` wins over `config.actionToggles`, and `config.readOnly: true` turns Edit, Copy and Delete off by default.
 * A non-boolean value counts as the default.
 *
 * @param {object} config The page's config.
 * @return {Array<{id: string, builtin: true, label: string}>} The enabled built-ins.
 */
function indexPageBuiltinStubs(config) {
	const toggles = isPlainObject(config.actionToggles) ? config.actionToggles : {}
	const flag = (key, readOnlyOff) => {
		if (typeof config[key] === 'boolean') {
			return config[key]
		}
		if (typeof toggles[key] === 'boolean') {
			return toggles[key]
		}
		return !(readOnlyOff && config.readOnly === true)
	}
	return [
		['view', flag('showViewAction', false)],
		['edit', flag('showEditAction', true)],
		['copy', flag('showCopyAction', true)],
		['delete', flag('showDeleteAction', true)],
	].filter(([, on]) => on).map(([id]) => ({ id, builtin: true, label: id }))
}

/**
 * Pattern matching the `manifest-resolve-sentinel` capability's
 * sentinel — `@resolve:<key>` where `<key>` is lowercase alphanumeric
 * with `_` / `-` separators. The full string IS the sentinel; partial
 * substitution like `prefix-@resolve:foo` is NOT supported and is left
 * as a plain string for downstream renderers.
 *
 * Build-time validation accepts this pattern as a valid `string` for
 * any `string`-typed field UNDER `pages[].config`, regardless of any
 * narrower per-field constraint. Other paths reject it explicitly.
 */
const SENTINEL_PATTERN = /^@resolve:[a-z][a-z0-9_-]*$/

/**
 * Test whether a string is a manifest `@resolve:` sentinel.
 *
 * @param {unknown} value Candidate value.
 * @return {boolean} True when the value is a fully-matched sentinel.
 */
function isSentinel(value) {
	return typeof value === 'string' && SENTINEL_PATTERN.test(value)
}

/**
 * Validate a manifest object against the manifest JSON Schema.
 *
 * Hand-rolled minimal validator covering the rules required by
 * REQ-JMR-001 of the json-manifest-renderer spec:
 *  - Top-level `version`, `menu`, `pages` are required.
 *  - `version` matches the semver pattern.
 *  - `pages[].type` is a non-empty string. Whether the type resolves
 *    to a real component is checked by CnPageRenderer at render time
 *    against the consumer-resolved `pageTypes` map; the validator
 *    cannot enforce that without knowing the runtime registry.
 *  - `pages[].id` is unique across the array.
 *  - Required fields on menu items and pages are present.
 *  - `dependencies` (when present) is an array of strings.
 *  - `pages[].component` is required when `type` is "custom".
 *  - Per-type `config` shape rules for the built-in types `logs`,
 *    `settings`, `chat`, `files` (REQ from manifest-page-type-extensions).
 *  - The `manifest-resolve-sentinel` sentinel `@resolve:<key>` is
 *    permissively accepted under `pages[].config.*` and explicitly
 *    REJECTED in `version`, `dependencies[]`, `menu[].route`,
 *    `menu[].id`, `pages[].id`, `pages[].route`, `pages[].component`,
 *    `pages[].headerComponent`, `pages[].actionsComponent`,
 *    `pages[].slots.*` — those are router invariants or registry
 *    keys.
 *
 * The richer schema constraints (`additionalProperties: false`, `format`
 * URI, etc.) are enforced by the BE / hydra CI validators that consume
 * the same schema file with Ajv. The FE validator is intentionally
 * narrow so a FE-only failure produces tight, actionable messages.
 *
 * @param {object} manifest The manifest object to validate.
 * @param {object} [options] Optional validation options.
 * @param {Array<string>} [options.allowedTypes] When provided, restrict
 *   the allowed `pages[].type` values to this list (plus `"custom"`).
 *   Useful in CI / build-time checks where the consumer's full
 *   `pageTypes` registry is known up-front. When omitted, any
 *   non-empty string is accepted; the runtime renderer logs a warning
 *   for unknown types.
 * @param {object} [options.schemas] v2 only: the object schemas, keyed by
 *   schema slug or `register/schema`; a local `visibleWhen` on a `tabs`
 *   widget tab must then name a property of its page's schema.
 * @return {{ valid: boolean, errors: string[], warnings?: string[] }} A v2 manifest also gets `warnings`, which never affect `valid`.
 */
export function validateManifest(manifest, options = {}) {
	// Dispatch to v2 validator when the manifest declares a v2 $schema.
	if (manifest && typeof manifest === 'object' && typeof manifest.$schema === 'string') {
		if (manifest.$schema.endsWith(V2_SCHEMA_SUFFIX)) {
			return validateManifestV2(manifest, options)
		}
		// $schema present but doesn't match any known schema URL —
		// warn once and fall through to v1 validator.
		const knownV1Suffix = '/app-manifest.schema.json'
		if (!manifest.$schema.endsWith(knownV1Suffix)) {
			if (!_unknownSchemaWarned) {
				// eslint-disable-next-line no-console
				console.warn(`[validateManifest] Unknown $schema URL "${manifest.$schema}". `
					+ 'Expected one of: app-manifest.schema.json (v1) or app-manifest-v2.schema.json (v2). '
					+ 'Falling back to v1 validator.')
				_unknownSchemaWarned = true
			}
		}
	}

	const errors = []

	if (!isPlainObject(manifest)) {
		return { valid: false, errors: ['manifest must be an object'] }
	}

	const versionPattern = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/

	if (typeof manifest.version !== 'string') {
		errors.push('/version must be a string')
	} else if (isSentinel(manifest.version)) {
		// `manifest-resolve-sentinel` REQ-MRS-004: sentinel is a router /
		// registry invariant violation when used here.
		errors.push(`/version "${manifest.version}" must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
	} else if (!versionPattern.test(manifest.version)) {
		errors.push(`/version "${manifest.version}" must match semver pattern`)
	}

	if (!Array.isArray(manifest.menu)) {
		errors.push('/menu must be an array')
	} else {
		manifest.menu.forEach((item, index) => {
			if (!isPlainObject(item)) {
				errors.push(`/menu/${index} must be an object`)
				return
			}
			if (typeof item.id !== 'string') {
				errors.push(`/menu/${index}/id must be a string`)
			} else if (isSentinel(item.id)) {
				errors.push(`/menu/${index}/id must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
			}
			if (typeof item.label !== 'string') {
				errors.push(`/menu/${index}/label must be a string`)
			}
			if (item.route !== undefined && isSentinel(item.route)) {
				errors.push(`/menu/${index}/route must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
			}
			if (item.children !== undefined && !Array.isArray(item.children)) {
				errors.push(`/menu/${index}/children must be an array`)
			}
			validateMenuAction(item, `/menu/${index}`, errors)
			// `visibleIf` validation — when set, must be a plain object;
			// the only known sub-key is `appInstalled` (non-empty string).
			validateMenuItemVisibleIf(item.visibleIf, `/menu/${index}/visibleIf`, errors)
			// Also validate visibleIf and action on children when present.
			if (Array.isArray(item.children)) {
				item.children.forEach((child, cIndex) => {
					if (isPlainObject(child)) {
						validateMenuAction(child, `/menu/${index}/children/${cIndex}`, errors)
						validateMenuItemVisibleIf(
							child.visibleIf,
							`/menu/${index}/children/${cIndex}/visibleIf`,
							errors,
						)
					}
				})
			}
		})
	}

	// `runtime` is optional; when present it MUST be a plain object.
	// The validator does not constrain its shape beyond that — the
	// contract lives in the schema description and the OR backend.
	if (manifest.runtime !== undefined && !isPlainObject(manifest.runtime)) {
		errors.push('/runtime must be an object when set')
	}

	const allowedTypes = Array.isArray(options.allowedTypes)
		? Array.from(new Set([...options.allowedTypes, 'custom']))
		: null

	if (!Array.isArray(manifest.pages)) {
		errors.push('/pages must be an array')
	} else {
		const seenIds = new Set()
		manifest.pages.forEach((page, index) => {
			if (!isPlainObject(page)) {
				errors.push(`/pages/${index} must be an object`)
				return
			}
			if (typeof page.id !== 'string') {
				errors.push(`/pages/${index}/id must be a string`)
			} else if (isSentinel(page.id)) {
				errors.push(`/pages/${index}/id must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
			} else if (seenIds.has(page.id)) {
				errors.push(`/pages/${index}/id "${page.id}" must be unique within pages[]`)
			} else {
				seenIds.add(page.id)
			}
			if (typeof page.route !== 'string') {
				errors.push(`/pages/${index}/route must be a string`)
			} else if (isSentinel(page.route)) {
				errors.push(`/pages/${index}/route must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
			}
			if (typeof page.title !== 'string') {
				errors.push(`/pages/${index}/title must be a string`)
			}
			if (typeof page.type !== 'string' || page.type.length === 0) {
				errors.push(`/pages/${index}/type must be a non-empty string`)
			} else if (allowedTypes && !allowedTypes.includes(page.type)) {
				errors.push(`/pages/${index}/type "${page.type}" must be one of: ${allowedTypes.join(', ')}`)
			}
			if (page.type === 'custom' && typeof page.component !== 'string') {
				errors.push(`/pages/${index}/component is required when type is "custom"`)
			}
			// `manifest-resolve-sentinel` REQ-MRS-004: registry-key
			// fields cannot be dynamic — they resolve at module-load
			// time against `customComponents`, before the loader runs.
			if (page.component !== undefined && isSentinel(page.component)) {
				errors.push(`/pages/${index}/component must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
			}
			if (page.headerComponent !== undefined && isSentinel(page.headerComponent)) {
				errors.push(`/pages/${index}/headerComponent must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
			}
			if (page.actionsComponent !== undefined && isSentinel(page.actionsComponent)) {
				errors.push(`/pages/${index}/actionsComponent must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
			}
			if (isPlainObject(page.slots)) {
				for (const [slotName, slotValue] of Object.entries(page.slots)) {
					if (isSentinel(slotValue)) {
						errors.push(`/pages/${index}/slots/${slotName} must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
					}
				}
			}

			// `public`, `chrome` and `guard`: a page an anonymous visitor
			// opens, a page that owns the whole window, and a page that may
			// hold router navigation (public-and-chromeless-pages).
			if (page.public !== undefined && typeof page.public !== 'boolean') {
				errors.push(`/pages/${index}/public must be a boolean`)
			}
			if (page.chrome !== undefined && page.chrome !== 'app' && page.chrome !== 'none') {
				errors.push(`/pages/${index}/chrome must be "app" or "none"`)
			}
			if (page.guard !== undefined && typeof page.guard !== 'boolean') {
				errors.push(`/pages/${index}/guard must be a boolean`)
			}

			// `sidebarComponent` (per-page named-view sidebar swap) MUST
			// be a non-empty string when set. Free-form otherwise — the
			// registry-membership check is a runtime concern handled by
			// CnPageRenderer (console.warn + fall-through). See
			// manifest-named-view-sidebar spec REQ-MNVS-1.
			if (page.sidebarComponent !== undefined) {
				if (typeof page.sidebarComponent !== 'string' || page.sidebarComponent.length === 0) {
					errors.push(`/pages/${index}/sidebarComponent must be a non-empty string`)
				}
			}

			// Per-type config-shape validation for built-in extended types.
			// (`manifest-page-type-extensions` spec — covers logs/settings/chat/files;
			//  `manifest-map-widget` spec adds `map`.)
			validateTypeConfig(page, index, errors)

			// Manifest-driven sidebar config — additive validation
			// (`manifest-abstract-sidebar` spec — covers index sidebar + detail sidebar tabs).
			validateSidebarConfig(page, index, errors)

			// Per-page top-level sidebar visibility flag — additive validation
			// (`manifest-detail-sidebar-config` spec — sibling of config,
			// applies to every page type).
			validatePageSidebar(page, index, errors)

			// Per-page soft-dependency gate. Validated rather than ignored
			// because a typo here fails OPEN: an unrecognised key is simply
			// not read, the gate never fires, and the page renders an empty
			// list that looks like "no data" instead of "install the app".
			validatePageRequiresApp(page, index, errors)

			// A redirect by initial-state value names pages of this manifest; a
			// misspelt id would send the reader to no page at all.
			validatePageRedirectByState(page, index, manifest.pages, errors)
		})
	}

	if (manifest.dependencies !== undefined) {
		if (!Array.isArray(manifest.dependencies)) {
			errors.push('/dependencies must be an array of strings or { id, required?, name? } objects')
		} else {
			manifest.dependencies.forEach((dep, index) => {
				// HARD/SOFT dependency model: an entry is either a string
				// (HARD) or an object { id, required?, name? } (required:false
				// = SOFT). See REQ-DIA-4.
				if (typeof dep === 'string') {
					if (isSentinel(dep)) {
						errors.push(`/dependencies/${index} must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
					}
				} else if (dep && typeof dep === 'object' && !Array.isArray(dep)) {
					if (typeof dep.id !== 'string' || dep.id === '') {
						errors.push(`/dependencies/${index}/id must be a non-empty string`)
					} else if (isSentinel(dep.id)) {
						errors.push(`/dependencies/${index}/id must not be a @resolve: sentinel (sentinels are only valid under pages[].config.*)`)
					}
					if (dep.required !== undefined && typeof dep.required !== 'boolean') {
						errors.push(`/dependencies/${index}/required must be a boolean`)
					}
					if (dep.name !== undefined && typeof dep.name !== 'string') {
						errors.push(`/dependencies/${index}/name must be a string`)
					}
				} else {
					errors.push(`/dependencies/${index} must be a string or a { id, required?, name? } object`)
				}
			})
		}
	}

	return { valid: errors.length === 0, errors }
}

/**
 * The schema a page's records follow, from the caller's map: `register/schema` first, then the slug.
 *
 * @param {object} page The page.
 * @param {object} schemas The caller's schemas.
 * @return {object|null} The schema, or null when the caller did not supply it.
 */
function pageObjectSchema(page, schemas) {
	const config = isPlainObject(page.config) ? page.config : {}
	if (typeof config.schema !== 'string' || config.schema === '') {
		return null
	}
	const keyed = typeof config.register === 'string' ? schemas[`${config.register}/${config.schema}`] : undefined
	const schema = isPlainObject(keyed) ? keyed : schemas[config.schema]
	return isPlainObject(schema) && isPlainObject(schema.properties) ? schema : null
}

/**
 * The record fields a locally decided condition reads (`@`-prefixed names are not record fields).
 *
 * @param {object} cond A visibleWhen predicate.
 * @param {string[]} fields Collected first path segments.
 * @return {string[]} The same array.
 */
function localConditionFields(cond, fields = []) {
	if (!isPlainObject(cond) || cond.source || cond.endpoint) {
		return fields
	}
	const parts = Array.isArray(cond.all) ? cond.all : (Array.isArray(cond.any) ? cond.any : null)
	if (parts) {
		parts.forEach((part) => localConditionFields(part, fields))
		return fields
	}
	if (typeof cond.field === 'string' && cond.field !== '' && !cond.field.startsWith('@')) {
		fields.push(cond.field.split('.')[0])
	}
	return fields
}

/**
 * Refuse a `tabs` widget tab whose local `visibleWhen` names a field the page schema lacks.
 *
 * @param {object} page The page.
 * @param {number} pIndex Its index in `pages[]`.
 * @param {object} schemas The caller's schemas.
 * @param {string[]} errors Collected errors.
 */
function validateTabConditionFields(page, pIndex, schemas, errors) {
	if (!isPlainObject(page)) {
		return
	}
	const schema = pageObjectSchema(page, schemas)
	if (!schema) {
		return
	}
	const visit = (node, path) => {
		if (Array.isArray(node)) {
			node.forEach((child, i) => visit(child, `${path}/${i}`))
			return
		}
		if (!isPlainObject(node)) {
			return
		}
		const tabs = node.widgetKey === 'tabs' && isPlainObject(node.props) && isPlainObject(node.props.content) ? node.props.content.tabs : null
		if (Array.isArray(tabs)) {
			tabs.forEach((tab, tIndex) => {
				if (!isPlainObject(tab)) {
					return
				}
				for (const field of localConditionFields(tab.visibleWhen)) {
					if (!Object.hasOwn(schema.properties, field)) {
						const name = tab.id || tab.widgetId || String(tIndex)
						errors.push(`${path}/props/content/tabs/${tIndex}/visibleWhen/field: tab "${name}" reads "${field}", which is not a property of schema "${page.config.schema}"`)
					}
				}
			})
		}
		for (const [key, value] of Object.entries(node)) {
			if (key !== 'props' || node.widgetKey !== 'tabs') {
				visit(value, `${path}/${key}`)
			}
		}
	}
	visit(page, `/pages/${pIndex}`)
}

function isPlainObject(value) {
	return value !== null && typeof value === 'object' && !Array.isArray(value)
}

// The accepted `type` values for `fields[]` entries: the settings-page set,
// and the form-page set, which also accepts `file` and the three device
// fields (see validateFieldsArray).
const FORM_FIELD_TYPES = ['boolean', 'number', 'string', 'enum', 'password', 'json']
/** Field types a settings section that declares an `endpoint` may use besides the plain ones. */
const SETTINGS_ENDPOINT_FIELD_TYPES = [...FORM_FIELD_TYPES, 'text', 'textarea', 'select', 'switch', 'secret', 'action', 'status', 'note', 'heading']
const FORM_PAGE_FIELD_TYPES = [...FORM_FIELD_TYPES, 'file', 'scan', ...DEVICE_FIELD_TYPES]

/**
 * Validate an index page's `config.dateBuckets`: the row's date field and at
 * least one bucket with a key and a label, `before` a whole number of days.
 *
 * @param {object|null} cfg The page's config.
 * @param {string} pathSlash JSON-path style prefix of the config.
 * @param {string} pathBracket Bracket style prefix of the config.
 * @param {string[]} errors The error array to push to (mutated).
 */
function validateDateBuckets(cfg, pathSlash, pathBracket, errors) {
	if (!cfg || cfg.dateBuckets === undefined) {
		return
	}
	const value = cfg.dateBuckets
	const buckets = isPlainObject(value) ? value.buckets : null
	const wellFormed = isPlainObject(value)
		&& typeof value.field === 'string' && value.field !== ''
		&& Array.isArray(buckets) && buckets.length > 0
		&& buckets.every((bucket) => isPlainObject(bucket)
			&& typeof bucket.key === 'string' && typeof bucket.label === 'string'
			&& (bucket.before === undefined || Number.isInteger(bucket.before)))
	if (!wellFormed) {
		errors.push(`${pathSlash}/dateBuckets (${pathBracket}.dateBuckets) must be { field, buckets: [{ key, label, before? }] } with at least one bucket`)
	}
}

/**
 * Validate a page's `config` object against per-type rules for the
 * built-in extended types: `logs`, `settings`, `chat`, `files`, `map`.
 *
 * Skips silently for any other type (including the original
 * `index | detail | dashboard | custom`) — those have free-form
 * `config` and are validated by their target component at runtime.
 *
 * Errors include both the JSON-path style (`/pages/N/config/...`) and
 * the bracket-style hint (`pages[N].config: ...`) from the
 * manifest-page-type-extensions spec scenarios so consumers searching
 * for either form find the message.
 *
 * @param {object} page The page entry being validated.
 * @param {number} index The page's index in `pages[]`.
 * @param {string[]} errors The error array to push to (mutated).
 */
function validateTypeConfig(page, index, errors) {
	if (!page || typeof page.type !== 'string') {
		return
	}
	const cfg = isPlainObject(page.config) ? page.config : null
	const pathBracket = `pages[${index}].config`
	const pathSlash = `/pages/${index}/config`

	switch (page.type) {
		case 'index': {
		// `manifest-config-refs` REQ-MCR — surface column / action shape
		// errors with sharp messages so consumers can locate the offending
		// field. Both arrays are OPTIONAL; only validated when present.
			validateColumnsArray(cfg, pathSlash, pathBracket, errors)
			validateActionsArray(cfg, pathSlash, pathBracket, errors)
			// `manifest-index-action-toggles` — typed config.actions block.
			// Schema-validated, but cross-check structure here for sharp
			// error paths (consumer typo in actions.<key> surfaces with
			// the path rather than a JSON Schema enum mismatch).
			validateIndexActionToggles(cfg, pathSlash, pathBracket, errors)
			validateDateBuckets(cfg, pathSlash, pathBracket, errors)
			break
		}
		case 'detail': {
		// `manifest-detail-sidebartabs` — typed validation for the
		// human-authored sidebar-tab declaration. Tab entries lift to
		// `widgets[]` with `slot:"sidebar"` + `tabGroup` via the CLI
		// transform; this validator catches authoring mistakes (missing
		// id/label, duplicate ids, non-array shape) before that.
			validateDetailSidebarTabs(cfg, pathSlash, pathBracket, errors)
			validateSidebarTabGroupRefs(page, index, errors)
			// detail-lookup-field: the record property the address may name.
			if (cfg && cfg.lookupField !== undefined && (typeof cfg.lookupField !== 'string' || cfg.lookupField === '')) {
				errors.push(`${pathSlash}/lookupField: ${pathBracket}.lookupField: must be a non-empty string`)
			}
			// `manifest-public-mode` — type='detail' supports the same
			// mode enum (`edit | create | public`) as type='form'. The
			// 'public' value marks unauthenticated token-scoped detail
			// pages — pair with @route.<param> token binding.
			validateConfigMode(cfg, pathSlash, pathBracket, errors)
			break
		}
		case 'logs': {
			const hasRegisterSchema = cfg && typeof cfg.register === 'string' && typeof cfg.schema === 'string'
			const hasSource = cfg && typeof cfg.source === 'string'
			if (!hasRegisterSchema && !hasSource) {
				errors.push(`${pathSlash}: ${pathBracket}: must declare register+schema or source`)
			}
			// Same column shorthand support as index.
			validateColumnsArray(cfg, pathSlash, pathBracket, errors)
			break
		}
		case 'dashboard': {
		// `manifest-config-refs` REQ-MCR — surface widgetDef / layoutItem
		// shape errors. Both arrays are OPTIONAL; only validated when
		// present.
			validateWidgetsArray(cfg, pathSlash, pathBracket, errors)
			validateLayoutArray(cfg, pathSlash, pathBracket, errors)
			// `manifest-widget-ref-page-content-type` — validate the
			// declarative content[] array. Each item MUST be a `widget-ref`
			// object with a valid `ref` URI. OPTIONAL — only validated when
			// the `content` key is present.
			validateContentArray(cfg, pathSlash, pathBracket, errors)
			break
		}
		case 'settings': {
		// `manifest-settings-orchestration` REQ-MSO-1: a settings page
		// MUST declare EXACTLY ONE of `sections` | `tabs`. When both
		// are set, emit the orchestration mutex error. When neither is
		// set, fall through to the legacy `sections required` error
		// (back-compat — REQ-MSO-7 / REQ-MSO-1 last scenario).
			const hasSections = cfg && Array.isArray(cfg.sections)
			const hasTabs = cfg && Array.isArray(cfg.tabs)

			if (hasSections && hasTabs) {
				errors.push(`${pathSlash}: ${pathBracket}: must declare exactly one of sections | tabs`)
				break
			}

			if (hasTabs) {
			// `manifest-settings-orchestration` REQ-MSO-2..4: validate
			// the `tabs[]` orchestration shape.
				if (cfg.tabs.length === 0) {
					errors.push(`${pathSlash}/tabs: ${pathBracket}.tabs: must contain at least 1 tab`)
					break
				}
				const seenTabIds = Object.create(null)
				cfg.tabs.forEach((tab, tIndex) => {
					if (!isPlainObject(tab)) {
						errors.push(`${pathSlash}/tabs/${tIndex}: must be an object`)
						return
					}
					if (typeof tab.id !== 'string' || tab.id.length === 0) {
						errors.push(`${pathSlash}/tabs/${tIndex}/id: required, must be a non-empty string`)
					}
					if (typeof tab.label !== 'string' || tab.label.length === 0) {
						errors.push(`${pathSlash}/tabs/${tIndex}/label: required, must be a non-empty string`)
					}
					// REQ-MSO-3: tab IDs must be unique within a page.
					if (typeof tab.id === 'string' && tab.id.length > 0) {
						if (seenTabIds[tab.id]) {
							errors.push(`${pathSlash}/tabs/${tIndex}/id: ${pathBracket}.tabs[${tIndex}].id: duplicate id "${tab.id}" — tab IDs must be unique within a page`)
						}
						seenTabIds[tab.id] = true
					}
					// `tab.sections` MUST be a non-empty array.
					if (!Array.isArray(tab.sections)) {
						errors.push(`${pathSlash}/tabs/${tIndex}/sections: ${pathBracket}.tabs[${tIndex}].sections: required, must be an array`)
						return
					}
					if (tab.sections.length === 0) {
						errors.push(`${pathSlash}/tabs/${tIndex}/sections: ${pathBracket}.tabs[${tIndex}].sections: must contain at least 1 section`)
						return
					}
					// REQ-MSO-4: each tab's sections follow the same rules
					// as the flat case — share the per-section validator.
					tab.sections.forEach((section, sIndex) => {
						validateSettingsSection(
							section,
							`${pathSlash}/tabs/${tIndex}/sections/${sIndex}`,
							`${pathBracket}.tabs[${tIndex}].sections[${sIndex}]`,
							errors,
						)
					})
				})
				break
			}

			// Flat `sections[]` (existing path — REQ-MSRS-* + back-compat).
			if (!hasSections) {
				errors.push(`${pathSlash}/sections: ${pathBracket}.sections: required, must be an array`)
				break
			}
			if (cfg.sections.length === 0) {
				errors.push(`${pathSlash}/sections: ${pathBracket}.sections: must contain at least 1 section`)
				break
			}
			cfg.sections.forEach((section, sIndex) => {
				validateSettingsSection(
					section,
					`${pathSlash}/sections/${sIndex}`,
					`${pathBracket}.sections[${sIndex}]`,
					errors,
				)
			})
			break
		}
		case 'chat': {
			const hasConversationSource = cfg && typeof cfg.conversationSource === 'string'
			const hasPostUrl = cfg && typeof cfg.postUrl === 'string'
			const hasMessagesEndpoint = cfg && typeof cfg.messagesEndpoint === 'string' && cfg.messagesEndpoint !== ''
			if (!hasConversationSource && !hasPostUrl && !hasMessagesEndpoint) {
				errors.push(`${pathSlash}: ${pathBracket}: must declare conversationSource, postUrl or messagesEndpoint`)
			}
			for (const key of ['threadsEndpoint', 'messagesEndpoint', 'feedbackEndpoint', 'recordsEndpoint', 'agentsEndpoint', 'markAllReadEndpoint']) {
				if (cfg && cfg[key] !== undefined && typeof cfg[key] !== 'string') {
					errors.push(`${pathSlash}/${key}: ${pathBracket}.${key}: must be a string`)
				}
			}
			for (const key of ['readOnly', 'stream', 'threadSearch']) {
				if (cfg && cfg[key] !== undefined && typeof cfg[key] !== 'boolean') {
					errors.push(`${pathSlash}/${key}: ${pathBracket}.${key}: must be a boolean`)
				}
			}
			if (cfg && cfg.threadFilters !== undefined) {
				const filters = cfg.threadFilters
				const valid = Array.isArray(filters) && filters.every((f) => f && typeof f.id === 'string' && f.id !== '' && typeof f.label === 'string')
				if (!valid) {
					errors.push(`${pathSlash}/threadFilters: ${pathBracket}.threadFilters: must be an array of { id, label } strings`)
				}
			}
			break
		}
		case 'files': {
			if (!cfg || typeof cfg.folder !== 'string' || cfg.folder.length === 0) {
				errors.push(`${pathSlash}/folder: ${pathBracket}.folder: required`)
			}
			break
		}
		case 'form': {
		// `manifest-form-page-type` REQ-MFPT-* — runtime form pages
		// MUST declare a non-empty fields[] array and exactly one of
		// submitHandler | submitEndpoint as the dispatch destination.
		// Optional submitMethod and mode are constrained to closed
		// enums so manifest typos surface at validate time.
			const hasFields = cfg && Array.isArray(cfg.fields) && cfg.fields.length > 0
			if (!hasFields) {
				errors.push(`${pathSlash}/fields: ${pathBracket}: form pages must declare a non-empty fields[] array`)
			} else {
				validateFieldsArray(cfg.fields, `${pathSlash}/fields`, errors, FORM_PAGE_FIELD_TYPES)
			}

			const hasHandler = cfg && typeof cfg.submitHandler === 'string' && cfg.submitHandler.length > 0
			const hasEndpoint = cfg && typeof cfg.submitEndpoint === 'string' && cfg.submitEndpoint.length > 0
			const dispatchCount = (hasHandler ? 1 : 0) + (hasEndpoint ? 1 : 0)
			if (dispatchCount !== 1) {
				errors.push(`${pathSlash}: ${pathBracket}: form pages must declare exactly one of submitHandler | submitEndpoint`)
			}

			if (cfg && cfg.submitMethod !== undefined) {
				const allowed = ['POST', 'PUT', 'PATCH']
				const upper = typeof cfg.submitMethod === 'string' ? cfg.submitMethod.toUpperCase() : null
				if (!upper || !allowed.includes(upper)) {
					errors.push(`${pathSlash}/submitMethod: ${pathBracket}.submitMethod: must be one of POST | PUT | PATCH`)
				}
			}

			validateFormRecordEndpoint(cfg, pathSlash, errors)
			validateFormOptionsEndpoint(cfg, pathSlash, errors)
			validateConfigMode(cfg, pathSlash, pathBracket, errors)
			validateSmartPaste(cfg, pathSlash, errors)
			break
		}
		case 'map': {
		// `manifest-map-widget` REQ-MMW-* — Leaflet map pages MUST
		// declare a length-2 finite-number `center`; `layers[]`
		// entries MUST have a closed-enum `type` and (except inline
		// geojson) a non-empty `url`; `markers.dataSource` MUST
		// declare exactly one of `url` OR `register + schema`.
			const allowedLayerTypes = ['tile', 'wms', 'wfs', 'geojson', 'image']
			const center = cfg && cfg.center
			const validCenter = Array.isArray(center)
				&& center.length === 2
				&& center.every((n) => typeof n === 'number' && Number.isFinite(n))
			if (!validCenter) {
				errors.push(`${pathSlash}/center: ${pathBracket}.center: must be a length-2 array of finite numbers`)
			}
			if (cfg && cfg.zoom !== undefined && (typeof cfg.zoom !== 'number' || !Number.isFinite(cfg.zoom))) {
				errors.push(`${pathSlash}/zoom: ${pathBracket}.zoom: must be a finite number`)
			}
			if (cfg && cfg.layers !== undefined) {
				if (!Array.isArray(cfg.layers)) {
					errors.push(`${pathSlash}/layers: ${pathBracket}.layers: must be an array`)
				} else {
					cfg.layers.forEach((layer, lIdx) => {
						const lPath = `${pathSlash}/layers[${lIdx}]`
						if (!layer || typeof layer !== 'object') {
							errors.push(`${lPath}: must be an object`)
							return
						}
						if (!allowedLayerTypes.includes(layer.type)) {
							errors.push(`${lPath}/type: must be one of tile | wms | wfs | geojson | image`)
						}
						if (layer.type === 'image') {
							// map-image-layer: a picture needs its pixel size.
							for (const dim of ['width', 'height']) {
								if (typeof layer[dim] !== 'number' || !(layer[dim] > 0)) {
									errors.push(`${lPath}/${dim}: an image layer needs a ${dim} in pixels (a positive number)`)
								}
							}
						}
						const hasUrl = typeof layer.url === 'string' && layer.url.length > 0
						const hasInlineGeojson = layer.type === 'geojson'
							&& layer.data
							&& typeof layer.data === 'object'
						if (!hasUrl && !hasInlineGeojson) {
							errors.push(`${lPath}/url: must be a non-empty string`)
						}
					})
				}
			}
			if (cfg && cfg.markers && typeof cfg.markers === 'object' && cfg.markers.dataSource) {
				const ds = cfg.markers.dataSource
				const hasUrl = typeof ds.url === 'string' && ds.url.length > 0
				const hasReg = typeof ds.register === 'string' && ds.register.length > 0
					&& typeof ds.schema === 'string' && ds.schema.length > 0
				const count = (hasUrl ? 1 : 0) + (hasReg ? 1 : 0)
				if (count !== 1) {
					errors.push(`${pathSlash}/markers/dataSource: ${pathBracket}.markers.dataSource: must declare exactly one of url | (register + schema)`)
				}
			}
			break
		}
		case 'wiki': {
		// `manifest-wiki-page-type` REQ — a wiki page renders one
		// manifest-declared markdown article (CnWikiPage). It MUST
		// declare both `register` and `schema` as non-empty strings so
		// the manifest stays the source of truth for which OpenRegister
		// register/schema the article body is read from.
			const hasRegister = cfg && typeof cfg.register === 'string' && cfg.register.length > 0
			const hasSchema = cfg && typeof cfg.schema === 'string' && cfg.schema.length > 0
			if (!hasRegister || !hasSchema) {
				errors.push(`${pathBracket}: wiki pages must declare register and schema`)
			}
			// `manifest-wiki-stabilise` REQ — the remaining typed config
			// fields the CnWikiPage component accepts MUST be strings when
			// present. Omitted fields are tolerated (runtime defaults take
			// over); unknown keys pass for forward-compat.
			validateWikiConfigFields(cfg, pathSlash, errors)
			break
		}
		default:
		// No per-type rules for index/detail/dashboard/custom or
		// consumer-defined types; their `config` shape is enforced
		// by the target component at runtime (or by a future spec).
			break
	}
}

/**
 * Validate the optional typed config fields of a `type:'wiki'` page
 * (`manifest-wiki-stabilise`). Each known field MUST be a string when
 * present; omitted fields are tolerated and unknown keys pass for
 * forward-compatibility. `register` / `schema` are validated by the
 * caller (they are required, not merely typed) so they are excluded
 * here.
 *
 * @param {object|null} cfg The page `config` object.
 * @param {string} pathSlash JSON-pointer prefix for the config object.
 * @param {string[]} errors Accumulator for error messages.
 */
function validateWikiConfigFields(cfg, pathSlash, errors) {
	if (!isPlainObject(cfg)) {
		return
	}
	const stringFields = [
		'contentField',
		'titleField',
		'idParam',
		'treeField',
		'sidebarTitleField',
		'parentField',
		'mode',
		'category',
		'categoryField',
		'scopeField',
		'orderField',
		'tocLabel',
		'sidebarRegister',
		'sidebarSchema',
		'emptyText',
		'emptyDescription',
		'emptyBodyText',
		'emptyBodyDescription',
	]
	stringFields.forEach((field) => {
		if (cfg[field] !== undefined && typeof cfg[field] !== 'string') {
			errors.push(`${pathSlash}/${field}: must be a string when set`)
		}
	})
}

/**
 * Validate the type-specific sidebar config introduced by the
 * `manifest-abstract-sidebar` change and extended by
 * `manifest-detail-sidebar-config`.
 *
 * - For `type: "index"` pages with `config.sidebar`:
 *   `sidebar` MUST be a plain object. When `enabled` / `show` is set
 *   it MUST be a boolean. When `columnGroups` is set it MUST be an
 *   array. When `facets` is set it MUST be an object. Unknown
 *   sub-fields are tolerated for forward-compat with future
 *   CnIndexSidebar props.
 *
 * - For `type: "detail"` pages with `config.sidebar`:
 *   `sidebar` MUST be either a Boolean (legacy) OR a plain object.
 *   When an object: `show` / `enabled` MUST be boolean when set;
 *   `register` / `schema` / `title` / `subtitle` MUST be string when
 *   set; `hiddenTabs` MUST be an array of strings when set; `tabs`
 *   follows the existing tabs-array rules.
 *
 * - For `type: "detail"` pages with `config.sidebarProps.tabs`
 *   (legacy path): same tab rules as above.
 *
 * Errors push JSON-pointer-shaped paths so the consumer can locate the
 * offending field without consulting the schema source.
 *
 * @param {object} page Page definition under validation
 * @param {number} pageIndex Index of the page in `manifest.pages`
 * @param {string[]} errors Accumulator for error messages
 */
function validateSidebarConfig(page, pageIndex, errors) {
	const config = page.config
	if (!isPlainObject(config)) {
		return
	}

	// --- Index sidebar ---
	if (page.type === 'index' && config.sidebar !== undefined) {
		const path = `/pages/${pageIndex}/config/sidebar`
		if (!isPlainObject(config.sidebar)) {
			errors.push(`${path} must be an object`)
		} else {
			if (config.sidebar.enabled !== undefined && typeof config.sidebar.enabled !== 'boolean') {
				errors.push(`${path}/enabled must be a boolean`)
			}
			// Visibility gate added by manifest-detail-sidebar-config.
			if (config.sidebar.show !== undefined && typeof config.sidebar.show !== 'boolean') {
				errors.push(`${path}/show must be a boolean`)
			}
			if (config.sidebar.columnGroups !== undefined && !Array.isArray(config.sidebar.columnGroups)) {
				errors.push(`${path}/columnGroups must be an array`)
			}
			if (config.sidebar.facets !== undefined && !isPlainObject(config.sidebar.facets)) {
				errors.push(`${path}/facets must be an object`)
			}
			if (config.sidebar.showMetadata !== undefined && typeof config.sidebar.showMetadata !== 'boolean') {
				errors.push(`${path}/showMetadata must be a boolean`)
			}
			if (config.sidebar.search !== undefined && !isPlainObject(config.sidebar.search)) {
				errors.push(`${path}/search must be an object`)
			}
		}
	}

	// --- Detail sidebar (Object form) ---
	// `manifest-detail-sidebar-config` promotes config.sidebar from a
	// pure boolean to a Boolean-OR-Object. Boolean form passes through
	// unchanged for v1.x back-compat. Object form mirrors index +
	// adds detail-specific fields.
	if (page.type === 'detail' && config.sidebar !== undefined) {
		const path = `/pages/${pageIndex}/config/sidebar`
		const sb = config.sidebar
		const isBool = typeof sb === 'boolean'
		const isObj = isPlainObject(sb)
		if (!isBool && !isObj) {
			errors.push(`${path} must be a boolean (legacy) or object`)
		} else if (isObj) {
			if (sb.show !== undefined && typeof sb.show !== 'boolean') {
				errors.push(`${path}/show must be a boolean`)
			}
			if (sb.enabled !== undefined && typeof sb.enabled !== 'boolean') {
				errors.push(`${path}/enabled must be a boolean`)
			}
			if (sb.register !== undefined && typeof sb.register !== 'string') {
				errors.push(`${path}/register must be a string`)
			}
			if (sb.schema !== undefined && typeof sb.schema !== 'string') {
				errors.push(`${path}/schema must be a string`)
			}
			if (sb.title !== undefined && typeof sb.title !== 'string') {
				errors.push(`${path}/title must be a string`)
			}
			if (sb.subtitle !== undefined && typeof sb.subtitle !== 'string') {
				errors.push(`${path}/subtitle must be a string`)
			}
			if (sb.hiddenTabs !== undefined) {
				if (!Array.isArray(sb.hiddenTabs)) {
					errors.push(`${path}/hiddenTabs must be an array of strings`)
				} else {
					sb.hiddenTabs.forEach((t, i) => {
						if (typeof t !== 'string') {
							errors.push(`${path}/hiddenTabs/${i} must be a string`)
						}
					})
				}
			}
			if (sb.tabs !== undefined) {
				validateDetailTabsArray(sb.tabs, `${path}/tabs`, errors)
			}
		}
	}

	// --- Detail sidebar tabs (legacy sidebarProps.tabs path) ---
	if (page.type === 'detail' && isPlainObject(config.sidebarProps) && config.sidebarProps.tabs !== undefined) {
		const tabsPath = `/pages/${pageIndex}/config/sidebarProps/tabs`
		validateDetailTabsArray(config.sidebarProps.tabs, tabsPath, errors)
	}
}

/**
 * Validate the manifest-abstract-sidebar tabs array. Hoisted so both
 * the legacy `config.sidebarProps.tabs` path and the new
 * `config.sidebar.tabs` path (manifest-detail-sidebar-config) reuse
 * the same rules.
 *
 * @param {unknown} tabs The candidate tabs value (expected: array of tab defs)
 * @param {string} tabsPath JSON-pointer-shaped path prefix for errors
 * @param {string[]} errors Accumulator
 */
function validateDetailTabsArray(tabs, tabsPath, errors) {
	if (!Array.isArray(tabs)) {
		errors.push(`${tabsPath} must be an array`)
		return
	}
	const seenIds = new Set()
	tabs.forEach((tab, tabIndex) => {
		const tabPath = `${tabsPath}/${tabIndex}`
		if (!isPlainObject(tab)) {
			errors.push(`${tabPath} must be an object`)
			return
		}
		if (typeof tab.id !== 'string' || tab.id.length === 0) {
			errors.push(`${tabPath}/id must be a non-empty string`)
		} else if (seenIds.has(tab.id)) {
			errors.push(`${tabPath}/id "${tab.id}" must be unique within tabs[]`)
		} else {
			seenIds.add(tab.id)
		}
		if (typeof tab.label !== 'string' || tab.label.length === 0) {
			errors.push(`${tabPath}/label must be a non-empty string`)
		}
		const hasWidgets = Array.isArray(tab.widgets) && tab.widgets.length > 0
		const hasComponent = typeof tab.component === 'string' && tab.component.length > 0
		if (hasWidgets && hasComponent) {
			errors.push(`${tabPath} must declare widgets OR component, not both`)
		}
		if (tab.widgets !== undefined && !Array.isArray(tab.widgets)) {
			errors.push(`${tabPath}/widgets must be an array when set`)
		}
		if (tab.component !== undefined && typeof tab.component !== 'string') {
			errors.push(`${tabPath}/component must be a string when set`)
		}
		if (tab.icon !== undefined && typeof tab.icon !== 'string') {
			errors.push(`${tabPath}/icon must be a string when set`)
		}
		if (tab.order !== undefined && typeof tab.order !== 'number') {
			errors.push(`${tabPath}/order must be a number when set`)
		}
	})
}

/**
 * Validate the per-page top-level `sidebar` field (sibling of `config`)
 * introduced by `manifest-detail-sidebar-config`.
 *
 * Applies to EVERY page type (including type='custom'). Currently the
 * only declared sub-field is `show: boolean` (visibility gate consumed
 * by CnAppRoot via the `cnPageSidebarVisible` inject). Unknown
 * sub-fields are tolerated for forward-compat with future fields
 * (e.g. position, width).
 *
 * @param {object} page Page entry
 * @param {number} pageIndex Index in `manifest.pages`
 * @param {string[]} errors Accumulator
 */
/**
 * Validate a page's `redirectByState`: the state key is named, the mapping is
 * an object of page ids, and every page id it names exists in the manifest.
 *
 * @param {object} page      The page definition.
 * @param {number} pageIndex Index of the page, for the error path.
 * @param {Array<object>} pages All pages of the manifest.
 * @param {Array<string>} errors Collected error messages, appended in place.
 *
 * @return {void}
 *
 * @spec openspec/changes/page-redirect-by-state/specs/page-redirect-by-state/spec.md
 */
function validatePageRedirectByState(page, pageIndex, pages, errors) {
	if (page.redirectByState === undefined) {
		return
	}

	const path = `/pages/${pageIndex}/redirectByState`
	const redirect = page.redirectByState
	if (!isPlainObject(redirect)) {
		errors.push(`${path} must be an object`)
		return
	}

	const state = redirect.state
	if (!isPlainObject(state) || typeof state.app !== 'string' || state.app === '' || typeof state.key !== 'string' || state.key === '') {
		errors.push(`${path}/state must be an { app, key } object of non-empty strings`)
	}

	if (!isPlainObject(redirect.routes)) {
		errors.push(`${path}/routes must be an object mapping a value to a page id`)
	}

	const ids = new Set((Array.isArray(pages) ? pages : []).map((entry) => entry && entry.id))
	const named = [
		...(isPlainObject(redirect.routes) ? Object.entries(redirect.routes).map(([value, id]) => [`${path}/routes/${value}`, id]) : []),
		...(redirect.default !== undefined ? [[`${path}/default`, redirect.default]] : []),
	]
	for (const [where, id] of named) {
		if (typeof id !== 'string' || id === '') {
			errors.push(`${where} must be a page id`)
		} else if (!ids.has(id)) {
			errors.push(`${where} names page "${id}", which does not exist`)
		} else if (id === page.id) {
			errors.push(`${where} names the page itself`)
		}
	}
}

/**
 * Validate a page's `requiresApp` soft-dependency gate.
 *
 * Accepts a non-empty app id, or `{ id, name? }` when the page wants a
 * human-readable name on the missing-dependency screen.
 *
 * This gates a WHOLE page and is for the deep link: a menu entry is hidden by
 * `visibleIf.appInstalled`, so the page is still reachable by bookmark, shared
 * URL, redirect or e2e spec. Gate a single widget with `visibleIf` instead —
 * a detail page may carry many widgets where only one needs the app.
 *
 * @param {object} page      The page definition.
 * @param {number} pageIndex Index of the page, for the error path.
 * @param {Array<string>} errors Collected error messages, appended in place.
 *
 * @return {void}
 */
function validatePageRequiresApp(page, pageIndex, errors) {
	if (page.requiresApp === undefined) {
		return
	}

	const path = `/pages/${pageIndex}/requiresApp`

	if (typeof page.requiresApp === 'string') {
		if (page.requiresApp.length === 0) {
			errors.push(`${path} must be a non-empty string`)
		}
		return
	}

	if (!isPlainObject(page.requiresApp)) {
		errors.push(`${path} must be a non-empty string or an { id, name? } object`)
		return
	}

	if (typeof page.requiresApp.id !== 'string' || page.requiresApp.id.length === 0) {
		errors.push(`${path}/id must be a non-empty string`)
	}

	if (
		page.requiresApp.name !== undefined
		&& (typeof page.requiresApp.name !== 'string' || page.requiresApp.name.length === 0)
	) {
		errors.push(`${path}/name must be a non-empty string when present`)
	}
}

function validatePageSidebar(page, pageIndex, errors) {
	if (page.sidebar === undefined) {
		return
	}
	const path = `/pages/${pageIndex}/sidebar`
	if (!isPlainObject(page.sidebar)) {
		errors.push(`${path} must be an object`)
		return
	}
	if (page.sidebar.show !== undefined && typeof page.sidebar.show !== 'boolean') {
		errors.push(`${path}/show must be a boolean`)
	}
}

/**
 * Validate `config.columns[]` for index / logs page types
 * (`manifest-config-refs` REQ-MCR).
 *
 * Each item is EITHER a string (legacy shorthand: just the property
 * key) OR an object matching the `column` $def — i.e. with at least
 * `key` and `label` non-empty strings. The schema admits the same
 * `oneOf` shape; this validator produces sharper messages when the
 * Object form is malformed.
 *
 * Skipped silently when `cfg` or `cfg.columns` is missing.
 *
 * @param {object} cfg The page's `config` block (or null)
 * @param {string} pathSlash JSON-pointer-style path prefix
 * @param {string} pathBracket Bracket-style path prefix
 * @param {string[]} errors Accumulator
 */
function validateColumnsArray(cfg, pathSlash, pathBracket, errors) {
	if (!cfg || cfg.columns === undefined) {
		return
	}
	if (!Array.isArray(cfg.columns)) {
		errors.push(`${pathSlash}/columns: ${pathBracket}.columns: must be an array when set`)
		return
	}
	cfg.columns.forEach((col, cIndex) => {
		const colPath = `${pathSlash}/columns/${cIndex}`
		if (typeof col === 'string') {
			// Legacy shorthand — accepted as-is.
			return
		}
		if (!isPlainObject(col)) {
			errors.push(`${colPath}: must be a string (legacy shorthand) or object`)
			return
		}
		if (typeof col.key !== 'string' || col.key.length === 0) {
			errors.push(`${colPath}/key: must be a non-empty string`)
		}
		if (typeof col.label !== 'string' || col.label.length === 0) {
			errors.push(`${colPath}/label: must be a non-empty string`)
		}
	})
}

/**
 * Closed enum of valid `config.mode` values for type='form' and
 * type='detail' pages (`manifest-public-mode`).
 *
 * @type {string[]}
 */
const ALLOWED_CONFIG_MODES = ['edit', 'create', 'public']

/**
 * Validate `config.mode` against the closed enum
 * (`manifest-public-mode`). Shared between type='form' and
 * type='detail' branches of `validateTypeConfig`. Omitted mode is
 * tolerated (consumers fall back to the component's default).
 *
 * @param {object} cfg The page's `config` block (or null)
 * @param {string} pathSlash JSON-pointer-style path prefix
 * @param {string} pathBracket Bracket-style path prefix
 * @param {string[]} errors Accumulator
 */
function validateConfigMode(cfg, pathSlash, pathBracket, errors) {
	if (!cfg || cfg.mode === undefined) {
		return
	}
	if (typeof cfg.mode !== 'string' || !ALLOWED_CONFIG_MODES.includes(cfg.mode)) {
		errors.push(`${pathSlash}/mode: ${pathBracket}.mode: must be one of ${ALLOWED_CONFIG_MODES.join(' | ')}`)
	}
}

/**
 * REQ-MAD-1 — Allowed shapes for `actions[].handler`. Either a
 * reserved keyword (`navigate` | `emit` | `none`) or a JS-identifier
 * registry name (alphanumeric + underscore, leading letter). Mirrors
 * the schema's `pattern` on the `handler` property.
 */
const HANDLER_PATTERN = /^(navigate|emit|none|[A-Za-z][A-Za-z0-9_]*)$/

/**
 * A form page that reads its record from an app endpoint
 * (form-page-endpoint-record): its keys are strings, and a `loadEndpoint`
 * needs a `submitEndpoint` to save the record to.
 *
 * @param {object|null} cfg The form page config.
 * @param {string} pathSlash The config's path, for the messages.
 * @param {Array<string>} errors The error list to add to.
 * @return {void}
 */
function validateFormRecordEndpoint(cfg, pathSlash, errors) {
	if (!cfg) {
		return
	}
	for (const key of ['loadEndpoint', 'recordPath', 'createEndpoint', 'refusedText']) {
		if (cfg[key] !== undefined && typeof cfg[key] !== 'string') {
			errors.push(`${pathSlash}/${key}: must be a string`)
		}
	}
	const hasEndpoint = typeof cfg.submitEndpoint === 'string' && cfg.submitEndpoint !== ''
	if (typeof cfg.loadEndpoint === 'string' && cfg.loadEndpoint !== '' && !hasEndpoint) {
		errors.push(`${pathSlash}/loadEndpoint: a form that loads its record needs a submitEndpoint to save it to`)
	}
}

/**
 * A form field that reads its choices from an app endpoint
 * (form-field-options-from-endpoint): `optionsEndpoint`, `optionsPath`,
 * `optionValue` and `optionLabel` are strings, and `optionsEndpoint` is an
 * `/apps/` path, so the page reads only from an app of this Nextcloud.
 *
 * @param {object|null} cfg The form page config.
 * @param {string} pathSlash The config's path, for the messages.
 * @param {Array<string>} errors The error list to add to.
 * @return {void}
 */
function validateFormOptionsEndpoint(cfg, pathSlash, errors) {
	if (!cfg || !Array.isArray(cfg.fields)) {
		return
	}
	cfg.fields.forEach((field, index) => {
		if (!isPlainObject(field)) {
			return
		}
		const fieldPath = `${pathSlash}/fields/${index}`
		for (const key of ['optionsEndpoint', 'optionsPath', 'optionValue', 'optionLabel']) {
			if (field[key] !== undefined && typeof field[key] !== 'string') {
				errors.push(`${fieldPath}/${key}: must be a string`)
			}
		}
		if (typeof field.optionsEndpoint === 'string' && !field.optionsEndpoint.startsWith('/apps/')) {
			errors.push(`${fieldPath}/optionsEndpoint: must be an /apps/ path`)
		}
	})
}

/**
 * Validate `config.smartPaste` on a form page (form-smart-paste).
 *
 * Every `fields` entry must name a declared `config.fields[].key`; `enabled`
 * needs a non-empty `handler` and a page that is not `public` (an unset
 * `mode` is `public`, as `CnFormPage` defaults it).
 *
 * @param {object} cfg The page's `config` block.
 * @param {string} pathSlash JSON-pointer-style path prefix of the config.
 * @param {string[]} errors Accumulator.
 */
function validateSmartPaste(cfg, pathSlash, errors) {
	const sp = cfg && cfg.smartPaste
	if (sp === undefined) {
		return
	}
	if (!isPlainObject(sp)) {
		errors.push(`${pathSlash}/smartPaste: must be an object`)
		return
	}
	const declared = new Set((Array.isArray(cfg.fields) ? cfg.fields : []).filter((f) => f && typeof f.key === 'string').map((f) => f.key))
	if (!Array.isArray(sp.fields) || sp.fields.length === 0) {
		errors.push(`${pathSlash}/smartPaste/fields: must list at least one field key`)
	} else {
		sp.fields.forEach((key, index) => {
			if (typeof key !== 'string' || !declared.has(key)) {
				errors.push(`${pathSlash}/smartPaste/fields[${index}]: "${key}" does not match any declared config.fields[].key`)
			}
		})
	}
	if (sp.enabled === true) {
		if (typeof sp.handler !== 'string' || sp.handler.length === 0) {
			errors.push(`${pathSlash}/smartPaste/handler: required, must be a non-empty string when enabled is true`)
		}
		if (cfg.mode === undefined || cfg.mode === 'public') {
			errors.push(`${pathSlash}/smartPaste/enabled: smart paste cannot be enabled on a public form; set mode to "edit" or "create"`)
		}
	}
}

/**
 * Validate `config.actions[]` for index page type
 * (`manifest-config-refs` REQ-MCR). Each entry MUST be an object with
 * non-empty `id` and `label` strings — matches the `action` $def's
 * `required: ["id","label"]`.
 *
 * @param {object} cfg The page's `config` block (or null)
 * @param {string} pathSlash JSON-pointer-style path prefix
 * @param {string} pathBracket Bracket-style path prefix
 * @param {string[]} errors Accumulator
 */
function validateActionsArray(cfg, pathSlash, pathBracket, errors) {
	if (!cfg || cfg.actions === undefined) {
		return
	}
	if (!Array.isArray(cfg.actions)) {
		errors.push(`${pathSlash}/actions: ${pathBracket}.actions: must be an array when set`)
		return
	}
	cfg.actions.forEach((action, aIndex) => {
		const actionPath = `${pathSlash}/actions/${aIndex}`
		if (!isPlainObject(action)) {
			errors.push(`${actionPath}: must be an object`)
			return
		}
		if (typeof action.id !== 'string' || action.id.length === 0) {
			errors.push(`${actionPath}/id: must be a non-empty string`)
		}
		if (typeof action.label !== 'string' || action.label.length === 0) {
			errors.push(`${actionPath}/label: must be a non-empty string`)
		}
		// REQ-MAD-1 / REQ-MAD-2 — `handler` (string, registry name OR
		// reserved keyword `navigate`/`emit`/`none`) and the matching
		// `navigate` requirement on `route`. Schema 1.3.0+.
		if (action.handler !== undefined) {
			if (typeof action.handler !== 'string') {
				errors.push(`${actionPath}/handler: must be a string when set`)
			} else if (!HANDLER_PATTERN.test(action.handler)) {
				errors.push(`${actionPath}/handler: "${action.handler}" must match `
					+ '"navigate" | "emit" | "none" | [A-Za-z][A-Za-z0-9_]*')
			}
			if (action.handler === 'navigate'
				&& (typeof action.route !== 'string' || action.route.length === 0)) {
				errors.push(`${actionPath}/route: required when handler is "navigate"`)
			}
		}
	})
}

/**
 * Validate `config.actionToggles` for index page type
 * (`manifest-index-action-toggles`). The block is OPTIONAL; when
 * present it MUST be a plain object whose values are booleans.
 * Unknown keys pass for forward-compat with future CnIndexPage props.
 *
 * Known keys (each maps to a CnIndexPage prop):
 *   showAdd, showFormDialog, showEditAction, showCopyAction,
 *   showDeleteAction, showMassImport, showMassExport, showMassCopy,
 *   showMassDelete, showViewToggle, selectable.
 *
 * @param {object} cfg The page's `config` block (or null)
 * @param {string} pathSlash JSON-pointer-style path prefix
 * @param {string} pathBracket Bracket-style path prefix
 * @param {string[]} errors Accumulator
 */
function validateIndexActionToggles(cfg, pathSlash, pathBracket, errors) {
	if (!cfg || cfg.actionToggles === undefined) {
		return
	}
	if (!isPlainObject(cfg.actionToggles)) {
		errors.push(`${pathSlash}/actionToggles: ${pathBracket}.actionToggles: must be an object`)
		return
	}
	for (const [key, value] of Object.entries(cfg.actionToggles)) {
		if (typeof value !== 'boolean') {
			errors.push(`${pathSlash}/actionToggles/${key}: ${pathBracket}.actionToggles.${key}: must be a boolean (got ${typeof value})`)
		}
	}
}

/**
 * Validate `config.sidebarTabs[]` for detail page type
 * (`manifest-detail-sidebartabs`). The block is OPTIONAL; when
 * present it MUST be an array of objects each carrying non-empty
 * `id` and `label` strings. Duplicate `id`s reject; unknown keys
 * pass for forward-compat (icon, order, component, _note, …).
 *
 * @param {object} cfg The page's `config` block (or null)
 * @param {string} pathSlash JSON-pointer-style path prefix
 * @param {string} pathBracket Bracket-style path prefix
 * @param {string[]} errors Accumulator
 */
function validateDetailSidebarTabs(cfg, pathSlash, pathBracket, errors) {
	if (!cfg || cfg.sidebarTabs === undefined) {
		return
	}
	if (!Array.isArray(cfg.sidebarTabs)) {
		errors.push(`${pathSlash}/sidebarTabs: ${pathBracket}.sidebarTabs: must be an array`)
		return
	}
	const seenIds = Object.create(null)
	cfg.sidebarTabs.forEach((tab, tIndex) => {
		const tabPath = `${pathSlash}/sidebarTabs/${tIndex}`
		const tabBracket = `${pathBracket}.sidebarTabs[${tIndex}]`
		if (!isPlainObject(tab)) {
			errors.push(`${tabPath}: must be an object`)
			return
		}
		if (typeof tab.id !== 'string' || tab.id.length === 0) {
			errors.push(`${tabPath}/id: ${tabBracket}.id: required, must be a non-empty string`)
		}
		if (typeof tab.label !== 'string' || tab.label.length === 0) {
			errors.push(`${tabPath}/label: ${tabBracket}.label: required, must be a non-empty string`)
		}
		if (typeof tab.id === 'string' && tab.id.length > 0) {
			if (seenIds[tab.id]) {
				errors.push(`${tabPath}/id: ${tabBracket}.id: duplicate "${tab.id}" — tab IDs must be unique within a page`)
			} else {
				seenIds[tab.id] = true
			}
		}
		if (tab.icon !== undefined && typeof tab.icon !== 'string') {
			errors.push(`${tabPath}/icon: must be a string when set`)
		}
		if (tab.order !== undefined && typeof tab.order !== 'number') {
			errors.push(`${tabPath}/order: must be a number when set`)
		}
		if (tab.component !== undefined && (typeof tab.component !== 'string' || tab.component.length === 0)) {
			errors.push(`${tabPath}/component: must be a non-empty string when set`)
		}
	})
}

/**
 * Cross-reference check: every `widgets[]` entry with
 * `slot === 'sidebar'` and a `tabGroup` value MUST match a declared
 * `config.sidebarTabs[].id`. Catches silent typos where a tab-bound
 * widget references a non-existent tab.
 *
 * Only runs when `widgets` is an array. Tolerates a missing
 * `sidebarTabs` declaration (the widgets[] can still validate
 * shape-wise; the cross-ref check is a documentation aid).
 *
 * @param {object} page The page object
 * @param {number} index The page index (for path)
 * @param {string[]} errors Accumulator
 */
function validateSidebarTabGroupRefs(page, index, errors) {
	if (!page || !Array.isArray(page.widgets) || page.widgets.length === 0) {
		return
	}
	const cfg = isPlainObject(page.config) ? page.config : null
	const declaredIds = new Set()
	if (cfg && Array.isArray(cfg.sidebarTabs)) {
		for (const tab of cfg.sidebarTabs) {
			if (tab && typeof tab.id === 'string' && tab.id.length > 0) {
				declaredIds.add(tab.id)
			}
		}
	}
	page.widgets.forEach((widget, wIndex) => {
		if (!isPlainObject(widget)) {
			return
		}
		if (widget.slot !== 'sidebar') {
			return
		}
		if (typeof widget.tabGroup !== 'string' || widget.tabGroup.length === 0) {
			return
		}
		if (declaredIds.size === 0) {
			errors.push(`pages[${index}]/widgets/${wIndex}/tabGroup: "${widget.tabGroup}" referenced but config.sidebarTabs[] is empty or missing — declare the tab to silence this error`)
			return
		}
		if (!declaredIds.has(widget.tabGroup)) {
			errors.push(`pages[${index}]/widgets/${wIndex}/tabGroup: "${widget.tabGroup}" must match a declared config.sidebarTabs[].id`)
		}
	})
}

/**
 * Validate `config.widgets[]` for dashboard page type
 * (`manifest-config-refs` REQ-MCR).
 *
 * @param {object} cfg The page's `config` block (or null)
 * @param {string} pathSlash JSON-pointer-style path prefix
 * @param {string} pathBracket Bracket-style path prefix
 * @param {string[]} errors Accumulator
 */
function validateWidgetsArray(cfg, pathSlash, pathBracket, errors) {
	if (!cfg || cfg.widgets === undefined) {
		return
	}
	if (!Array.isArray(cfg.widgets)) {
		errors.push(`${pathSlash}/widgets: ${pathBracket}.widgets: must be an array when set`)
		return
	}
	cfg.widgets.forEach((widget, wIndex) => {
		const widgetPath = `${pathSlash}/widgets/${wIndex}`
		if (!isPlainObject(widget)) {
			errors.push(`${widgetPath}: must be an object`)
			return
		}
		if (typeof widget.id !== 'string' || widget.id.length === 0) {
			errors.push(`${widgetPath}/id: must be a non-empty string`)
		}
		if (typeof widget.title !== 'string' || widget.title.length === 0) {
			errors.push(`${widgetPath}/title: must be a non-empty string`)
		}
		if (typeof widget.type !== 'string' || widget.type.length === 0) {
			errors.push(`${widgetPath}/type: must be a non-empty string`)
		}
		if (widget.type === 'chart') {
			validateChartBaseline(widget.content, `${widgetPath}/content`, errors)
			validateChartBaseline(widget.props, `${widgetPath}/props`, errors)
		}
	})
}

/**
 * Validate a chart widget's `valueAxisBaseline` against its closed enum.
 *
 * The key lives inside the deliberately free-form widget `props` / `content`
 * bag, which no JSON Schema in this repo constrains — so a misspelt value
 * validated clean and then fell back to `auto` at render time, which is the
 * exact framing the author was overriding, with nothing in the manifest to
 * explain it. Omitted is fine (the component's default applies).
 *
 * @param {object|null} bag The widget's `props` or `content` block.
 * @param {string} path JSON-pointer-style path prefix for the message.
 * @param {string[]} errors Accumulator.
 * @return {void}
 */
function validateChartBaseline(bag, path, errors) {
	if (!isPlainObject(bag)) {
		return
	}
	const value = bag.valueAxisBaseline
	if (value === undefined || value === null) {
		return
	}
	if (typeof value !== 'string' || !CHART_VALUE_AXIS_BASELINES.includes(value)) {
		errors.push(`${path}/valueAxisBaseline: must be one of ${CHART_VALUE_AXIS_BASELINES.join(' | ')}`)
	}
}

/**
 * Validate `config.layout[]` for dashboard page type
 * (`manifest-config-refs` REQ-MCR). Each entry MUST be an object with
 * non-empty `id`, `widgetId` strings, and integer `gridX`/`gridY` >= 0,
 * `gridWidth`/`gridHeight` >= 1 — matches the `layoutItem` $def.
 *
 * @param {object} cfg The page's `config` block (or null)
 * @param {string} pathSlash JSON-pointer-style path prefix
 * @param {string} pathBracket Bracket-style path prefix
 * @param {string[]} errors Accumulator
 */
function validateLayoutArray(cfg, pathSlash, pathBracket, errors) {
	if (!cfg || cfg.layout === undefined) {
		return
	}
	if (!Array.isArray(cfg.layout)) {
		errors.push(`${pathSlash}/layout: ${pathBracket}.layout: must be an array when set`)
		return
	}
	cfg.layout.forEach((item, lIndex) => {
		const layoutPath = `${pathSlash}/layout/${lIndex}`
		if (!isPlainObject(item)) {
			errors.push(`${layoutPath}: must be an object`)
			return
		}
		if (typeof item.id !== 'string' || item.id.length === 0) {
			errors.push(`${layoutPath}/id: must be a non-empty string`)
		}
		if (typeof item.widgetId !== 'string' || item.widgetId.length === 0) {
			errors.push(`${layoutPath}/widgetId: must be a non-empty string`)
		}
		const checkInt = (key, min) => {
			if (typeof item[key] !== 'number' || !Number.isInteger(item[key])) {
				errors.push(`${layoutPath}/${key}: must be an integer`)
			} else if (item[key] < min) {
				errors.push(`${layoutPath}/${key}: must be >= ${min}`)
			}
		}
		checkInt('gridX', 0)
		checkInt('gridY', 0)
		checkInt('gridWidth', 1)
		checkInt('gridHeight', 1)
	})
}

/**
 * Validate a single `sections[]` entry for `type:"settings"` pages.
 * Shared between the flat `pages[].config.sections[]` path AND the
 * tab-nested `pages[].config.tabs[].sections[]` path
 * (`manifest-settings-orchestration` REQ-MSO-4).
 *
 * Enforces the rich-sections REQ-MSRS-1 mutex (`fields | component |
 * widgets` exactly-one-of) plus per-widget shape rules. The new
 * `widget.type === "component"` discriminator (REQ-MSO-6) requires
 * `componentName: <non-empty string>`.
 *
 * @param {unknown} section The section under validation
 * @param {string} pathSlash JSON-pointer-style path prefix for errors
 * @param {string} pathBracket Human-readable bracket-path for errors
 * @param {string[]} errors Accumulator
 */
function validateSettingsSection(section, pathSlash, pathBracket, errors) {
	if (!isPlainObject(section)) {
		errors.push(`${pathSlash}: must be an object`)
		return
	}
	if (typeof section.title !== 'string') {
		errors.push(`${pathSlash}/title: required, must be a string`)
	}

	// `manifest-settings-rich-sections` REQ-MSRS-1: exactly one of
	// fields | component | widgets.
	const hasFields = Array.isArray(section.fields)
	const hasComponent = typeof section.component === 'string' && section.component.length > 0
	const hasWidgets = Array.isArray(section.widgets) && section.widgets.length > 0
	const bodyCount = (hasFields ? 1 : 0) + (hasComponent ? 1 : 0) + (hasWidgets ? 1 : 0)

	if (bodyCount !== 1) {
		errors.push(`${pathSlash}: ${pathBracket}: must declare exactly one of fields | component | widgets`)
	}

	// `widgets` set but not an array (string / object / etc.)
	if (section.widgets !== undefined && !Array.isArray(section.widgets)) {
		errors.push(`${pathSlash}/widgets: must be an array when set`)
	}

	// `component` set but not a string.
	if (section.component !== undefined && typeof section.component !== 'string') {
		errors.push(`${pathSlash}/component: must be a string when set`)
	}

	// Per-widget shape rules.
	if (hasWidgets) {
		section.widgets.forEach((widget, wIndex) => {
			if (!isPlainObject(widget)) {
				errors.push(`${pathSlash}/widgets/${wIndex}: must be an object`)
				return
			}
			if (typeof widget.type !== 'string' || widget.type.length === 0) {
				errors.push(`${pathSlash}/widgets/${wIndex}/type: must be a non-empty string`)
				return
			}
			// `manifest-settings-orchestration` REQ-MSO-6: when the
			// discriminator is "component", `componentName` MUST be a
			// non-empty string. Other widget types ignore
			// `componentName`.
			if (widget.type === 'component') {
				if (typeof widget.componentName !== 'string' || widget.componentName.length === 0) {
					errors.push(`${pathSlash}/widgets/${wIndex}/componentName: required when type is "component", must be a non-empty string`)
				}
			}
		})
	}

	// `manifest-config-refs` REQ-MCR — when fields[] body is used,
	// each entry must match the formField $def shape.
	if (hasFields) {
		const hasEndpoint = isPlainObject(section.endpoint)
		validateFieldsArray(section.fields, `${pathSlash}/fields`, errors, hasEndpoint ? SETTINGS_ENDPOINT_FIELD_TYPES : FORM_FIELD_TYPES)
	}
	if (section.endpoint !== undefined) {
		if (!isPlainObject(section.endpoint)) {
			errors.push(`${pathSlash}/endpoint: must be an object { load, save }`)
		} else {
			['load', 'save'].forEach((key) => {
				if (section.endpoint[key] !== undefined && (typeof section.endpoint[key] !== 'string' || section.endpoint[key] === '')) {
					errors.push(`${pathSlash}/endpoint/${key}: must be a non-empty string`)
				}
			})
		}
	}
}

const MENU_ACTIONS = ['user-settings']

/**
 * Validate the optional `action` field on a menu item. The schema
 * declares a closed enum ("user-settings" only); this helper enforces
 * that constraint at validate time so manifest typos surface
 * immediately rather than silently no-op'ing in CnAppNav (where
 * unknown action values fall through the click handler).
 *
 * Added in schema 1.5.0 alongside the user-settings action.
 *
 * @param {object} item Menu item (top-level or leaf child).
 * @param {string} path JSON path of this item (e.g. `/menu/0`).
 * @param {string[]} errors Error array to push to (mutated).
 */
function validateMenuAction(item, path, errors) {
	if (item.action === undefined) {
		return
	}
	if (typeof item.action !== 'string' || !MENU_ACTIONS.includes(item.action)) {
		errors.push(`${path}/action must be one of: ${MENU_ACTIONS.join(', ')}`)
	}
}

/**
 * Validate a `visibleIf` block on a menu item or nested child.
 *
 * `visibleIf` is optional; when present it MUST be a plain object.
 * Supported sub-keys:
 *
 *   - `appInstalled` (reserved) — a non-empty string naming the Nextcloud
 *     app whose installation gates the entry.
 *   - Any other key is treated as a dot-separated context path into
 *     `manifest.runtime` (e.g. `"user.primaryRole"`). Its value is a
 *     predicate expression: a scalar (shorthand eq) or an operator object
 *     (`{ eq }`, `{ in }`, `{ notIn }`, `{ gt }`, `{ gte }`, `{ lt }`,
 *     `{ lte }`, `{ truthy }`).
 *
 * @param {object|undefined} visibleIf The candidate value (may be undefined)
 * @param {string} path JSON-pointer-style path prefix for error messages
 * @param {string[]} errors Accumulator
 */
function validateMenuItemVisibleIf(visibleIf, path, errors) {
	if (visibleIf === undefined) {
		return
	}
	if (!isPlainObject(visibleIf)) {
		errors.push(`${path} must be an object when set`)
		return
	}
	// Validate the reserved `appInstalled` key.
	if (visibleIf.appInstalled !== undefined) {
		if (typeof visibleIf.appInstalled !== 'string' || visibleIf.appInstalled.length === 0) {
			errors.push(`${path}/appInstalled must be a non-empty string`)
		}
	}
	// Validate context-path predicate keys (any non-reserved key).
	const RESERVED = new Set(['appInstalled'])
	for (const key of Object.keys(visibleIf)) {
		if (RESERVED.has(key)) {
			continue
		}
		// Context path key must be dot-separated with non-empty segments.
		const segments = key.split('.')
		if (segments.some((s) => s.length === 0) || key.length === 0) {
			errors.push(`${path}/${key}: context path must be a non-empty dot-separated string with non-empty segments`)
			continue
		}
		// Predicate value validation.
		const predicate = visibleIf[key]
		if (predicate !== null && typeof predicate === 'object') {
			if (
				Object.hasOwn(predicate, 'in')
				&& !Array.isArray(predicate.in)
			) {
				errors.push(`${path}/${key}/in: "in" operator value must be an array`)
			}
			if (
				Object.hasOwn(predicate, 'notIn')
				&& !Array.isArray(predicate.notIn)
			) {
				errors.push(`${path}/${key}/notIn: "notIn" operator value must be an array`)
			}
			// Unknown operator keys are tolerated (forward-compat) — no error.
		}
		// Scalar predicates (string, number, boolean, null) are always valid.
	}
}

/**
 * Pattern matching the `openregister://widget/<schemaSlug>/<widgetSlug>` URI.
 * schemaSlug: lowercase alphanumeric + hyphens.
 * widgetSlug: starts with a letter (upper or lower), then alphanumeric + hyphens.
 *   camelCase is supported (e.g. `coverageGrid`).
 */
const WIDGET_REF_URI_PATTERN = /^openregister:\/\/widget\/[a-z0-9-]+\/[a-zA-Z][a-zA-Z0-9-]+$/

/**
 * Validate `config.content[]` for dashboard page type
 * (`manifest-widget-ref-page-content-type`). Each item MUST be an
 * object with:
 *   - `type` === "widget-ref" (the only supported discriminator)
 *   - `ref` matching `openregister://widget/<schemaSlug>/<widgetSlug>`
 *
 * Skipped silently when `cfg` or `cfg.content` is missing.
 *
 * @param {object|null} cfg The page's `config` block (or null)
 * @param {string} pathSlash JSON-pointer-style path prefix
 * @param {string} pathBracket Bracket-style path prefix
 * @param {string[]} errors Accumulator
 */
function validateContentArray(cfg, pathSlash, pathBracket, errors) {
	if (!cfg || cfg.content === undefined) {
		return
	}
	if (!Array.isArray(cfg.content)) {
		errors.push(`${pathSlash}/content: ${pathBracket}.content: must be an array when set`)
		return
	}
	cfg.content.forEach((item, cIndex) => {
		const itemPath = `${pathSlash}/content/${cIndex}`
		if (!isPlainObject(item)) {
			errors.push(`${itemPath}: must be an object`)
			return
		}
		if (item.type !== 'widget-ref') {
			errors.push(`${itemPath}/type: must be "widget-ref" (got "${item.type}")`)
		}
		if (typeof item.ref !== 'string' || item.ref.length === 0) {
			errors.push(`${itemPath}/ref: must be a non-empty string`)
		} else if (!WIDGET_REF_URI_PATTERN.test(item.ref)) {
			errors.push(`${itemPath}/ref: "${item.ref}" must match openregister://widget/<schemaSlug>/<widgetSlug> `
				+ '(slugs: lowercase letters, digits, hyphens; widgetSlug must start with a letter)')
		}
	})
}

/**
 * Validate `config.sections[].fields[]` for settings page type
 * (`manifest-config-refs` REQ-MCR) and `config.fields[]` for form pages.
 * Each field MUST be an object with non-empty `key`, `label` strings and
 * `type` in the closed enum `boolean | number | string | enum | password |
 * json`, which matches the `formField` $def.
 *
 * A form page also accepts `file`. A settings page does not: it saves to
 * app config, which has no place for file content, and CnSettingsPage has
 * no file input to render.
 *
 * @param {unknown} fields The candidate fields value
 * @param {string} fieldsPath JSON-pointer-style path prefix for errors
 * @param {string[]} errors Accumulator
 * @param {string[]} [allowedTypes] The accepted `type` values. Defaults to
 *   the settings set, `FORM_FIELD_TYPES`.
 */
function validateFieldsArray(fields, fieldsPath, errors, allowedTypes = FORM_FIELD_TYPES) {
	if (!Array.isArray(fields)) {
		return
	}
	fields.forEach((field, fIndex) => {
		const fieldPath = `${fieldsPath}/${fIndex}`
		if (!isPlainObject(field)) {
			errors.push(`${fieldPath}: must be an object`)
			return
		}
		if (typeof field.key !== 'string' || field.key.length === 0) {
			errors.push(`${fieldPath}/key: must be a non-empty string`)
		}
		if (typeof field.label !== 'string' || field.label.length === 0) {
			errors.push(`${fieldPath}/label: must be a non-empty string`)
		}
		if (typeof field.type !== 'string' || field.type.length === 0) {
			errors.push(`${fieldPath}/type: must be a non-empty string`)
		} else if (!allowedTypes.includes(field.type)) {
			errors.push(`${fieldPath}/type: must be one of ${allowedTypes.join(', ')}`)
		}
		if (field.type === 'file') {
			if (field.multiple !== undefined && typeof field.multiple !== 'boolean') {
				errors.push(`${fieldPath}/multiple: must be a boolean`)
			}
			if (field.capture !== undefined && field.capture !== 'environment' && field.capture !== 'user') {
				errors.push(`${fieldPath}/capture: must be one of environment, user`)
			}
		}
		validateDeviceField(field, fieldPath, errors)
	})
}

/**
 * Check the options of a `signature`, `audio` or `location` form field.
 *
 * @param {object} field The field.
 * @param {string} fieldPath JSON-pointer-ish path of the field.
 * @param {string[]} errors Collected errors (mutated).
 * @return {void}
 * @spec openspec/changes/form-signature-audio-location-fields/specs/manifest-form-logic/spec.md#requirement-form-pages-accept-signature-audio-and-location-fields
 */
function validateDeviceField(field, fieldPath, errors) {
	const booleans = { signature: ['allowTyped', 'allowDrawn'], location: ['allowMapPick', 'auto'] }[field.type] || []
	booleans.forEach((key) => {
		if (field[key] !== undefined && typeof field[key] !== 'boolean') {
			errors.push(`${fieldPath}/${key}: must be a boolean`)
		}
	})
	if (field.type === 'signature' && field.allowTyped === false && field.allowDrawn === false) {
		errors.push(`${fieldPath}: a signature field must allow drawing or typing`)
	}
	if (field.type === 'audio') {
		const seconds = field.maxSeconds
		if (seconds !== undefined && (!Number.isInteger(seconds) || seconds < 5 || seconds > 120)) {
			errors.push(`${fieldPath}/maxSeconds: must be a whole number from 5 to 120`)
		}
		if (field.maxSize !== undefined && (!Number.isInteger(field.maxSize) || field.maxSize < 1)) {
			errors.push(`${fieldPath}/maxSize: must be a positive whole number`)
		}
	}
	if (field.type === 'scan' && field.formats !== undefined) {
		if (!Array.isArray(field.formats) || field.formats.some((f) => !['qr', 'code128', 'ean13'].includes(f))) {
			errors.push(`${fieldPath}/formats: must be a list of qr, code128, ean13`)
		}
	}
	if (field.type === 'location') {
		['latField', 'lngField'].forEach((key) => {
			if (typeof field[key] !== 'string' || field[key].length === 0) {
				errors.push(`${fieldPath}/${key}: a location field must name ${key}`)
			}
		})
		if (field.accuracyField !== undefined && (typeof field.accuracyField !== 'string' || field.accuracyField.length === 0)) {
			errors.push(`${fieldPath}/accuracyField: must be a non-empty string`)
		}
	}
}
