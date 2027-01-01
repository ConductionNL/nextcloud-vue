/**
 * vue-docgen-cli config — generates per-component reference partials
 * from SFC source. Output is consumed by Docusaurus pages via MDX import.
 *
 * Phase 1 spike: scoped to CnDataTable only. Once the output looks right,
 * Phase 3 expands the glob to all Cn* components.
 *
 * MDX-3 brace safety: `escapeMdxBraces()` runs over every generated
 * description / default cell to backslash-escape `{` and `}` characters
 * that aren't already inside backticks. Without this, prop defaults like
 * `'{name}'` or JSDoc examples mentioning `{appId}` would be parsed as
 * JSX expressions and crash the Docusaurus build.
 */

const fs = require('fs')
const path = require('path')

// Resolve from project root regardless of where vue-docgen-cli is invoked.
const REPO_ROOT = path.resolve(__dirname, '..')

/**
 * The OpenRegister reliance per component, written by
 * scripts/openregister-reliance.js right before docgen runs. Missing when
 * docgen is run on its own; the reference then simply has no reliance line.
 */
function loadReliance() {
	const file = path.join(REPO_ROOT, 'docs/components/_generated/reliance.json')
	if (!fs.existsSync(file)) {
		return {}
	}
	return JSON.parse(fs.readFileSync(file, 'utf8')).components ?? {}
}
const RELIANCE = loadReliance()

const RELIANCE_WORDING = {
	none: 'does not touch OpenRegister, directly or through anything it imports',
	light: 'touches OpenRegister lightly',
	medium: 'relies on OpenRegister for part of what it does',
	heavy: 'cannot work without OpenRegister',
}

/**
 * @param {string} componentName e.g. CnDeleteDialog
 * @return {string|null} markdown block, or null when the component has no entry
 */
function renderReliance(componentName) {
	const entry = RELIANCE[componentName]
	if (!entry) {
		return null
	}
	const lines = [
		'### OpenRegister reliance',
		`**${entry.tier}**: this component ${RELIANCE_WORDING[entry.tier]}. ${entry.direct} direct reference${entry.direct === 1 ? '' : 's'}, ${entry.transitive} file${entry.transitive === 1 ? '' : 's'} reached through imports.`,
	]
	if (entry.via.length > 0) {
		lines.push('')
		lines.push('Through: ' + entry.via.map((name) => '`' + name + '`').join(', ') + '.')
	}
	lines.push('')
	lines.push('See the [reliance overview](./index.md#openregister-reliance) for the filterable list.')
	return lines.join('\n')
}

/**
 * Make a JSDoc string safe inside MDX 3 markdown outside inline-code spans:
 *
 *   - `{` / `}` are escaped with a backslash so MDX doesn't read them as
 *     JSX expression delimiters (would throw `ReferenceError: <name> is
 *     not defined`).
 *   - `<` / `>` are HTML-entity-encoded so MDX doesn't read them as the
 *     start of a JSX element (would throw `Unexpected character` when a
 *     TS-style generic like `Array<{key, label}>` appears in a JSDoc
 *     description).
 *
 * Inside backticks (single inline-code spans) the content is left as-is —
 * MDX treats it as code and skips JSX/expression parsing.
 *
 * @param {string} text The text to escape.
 */
function escapeMdxBraces(text) {
	if (!text) {
		return text
	}
	let out = ''
	let inCode = false
	for (let i = 0; i < text.length; i++) {
		const c = text[i]
		if (c === '`') {
			inCode = !inCode
			out += c
		} else if (c === '$' && text[i + 1] === '{') {
			// Escape ${...} template literal expressions everywhere — MDX executes
			// them as JavaScript during SSG even inside backtick code spans. A
			// source template literal's own backticks also throw inCode off, so
			// the brace is escaped here and not left to the branch below.
			out += '\\$\\{'
			i++
		} else if (!inCode && (c === '{' || c === '}')) {
			out += '\\' + c
		} else if (c === '<') {
			// Escape < everywhere — Docusaurus MDX parses JSX tags even inside
			// backtick code spans in table cells, so we must escape unconditionally.
			out += '&lt;'
		} else if (c === '>') {
			out += '&gt;'
		} else {
			out += c
		}
	}
	return out
}

module.exports = {
	componentsRoot: path.join(REPO_ROOT, 'src/components'),
	// Phase 3: walk every Cn*/Cn*.vue. The CI freshness gate (`git diff
	// --exit-code docs/components/_generated/`) treats this as the
	// authoritative set, so any new Cn* component will land its own
	// partial in the same PR.
	//
	// CnIconBrowserPanel is an internal-only subcomponent (not exported from
	// src/index.js and has no parent doc page), so it's excluded to avoid an
	// orphaned partial Docusaurus would flag as unreferenced.
	//
	// CnMenuWidget/CnMenuTreeNode.vue is the private subcomponent of
	// CnMenuWidget (imported only from CnMenuWidget.vue). Its basename
	// collides with the public CnMenuTreeNode/CnMenuTreeNode.vue editor
	// — both would write to _generated/CnMenuTreeNode.md, corrupting the
	// file with a partial overwrite. Excluding the private one keeps the
	// public editor's partial clean.
	//
	// CnFormPage/CnFormLinesField.vue is the internal row editor of a form
	// page `lines` field (imported only from CnFormPage.vue, not exported),
	// documented in cn-form-page.md, so it gets no partial of its own.
	components: [
		'Cn*/Cn*.vue',
		'!**/CnIconBrowserPanel.vue',
		'!**/CnMenuWidget/CnMenuTreeNode.vue',
		'!**/CnFormPage/CnFormLinesField.vue',
	],
	outDir: path.join(REPO_ROOT, 'docs/components/_generated'),

	// Each component gets its own .md file.
	getDestFile: (file, config) => {
		const componentName = path.basename(file, '.vue')
		return path.join(config.outDir, `${componentName}.md`)
	},

	templates: {
		// Top-level component template. Reference tables only — no top-level H1
		// and no narrative description. The Docusaurus page that imports this
		// partial owns the narrative and headings; this partial slots into a
		// ## Reference section on that page.
		component(renderedUsage, doc, config, fileName, _requiresMd, _subComponent) {
			const { props, events, slots, methods } = doc
			// Use the actual SFC path so nested components (e.g.
			// `CnObjectSidebar/CnFilesTab.vue`) stamp the correct location
			// rather than the assumed `src/components/<displayName>/...` path.
			// vue-docgen-cli passes `fileName` relative to `componentsRoot`,
			// so resolve against that to get an absolute path before making
			// it repo-relative.
			const absFile = path.isAbsolute(fileName)
				? fileName
				: path.resolve(config.componentsRoot, fileName)
			const relPath = path.relative(REPO_ROOT, absFile).split(path.sep).join('/')
			const stamp = `<!-- AUTO-GENERATED by vue-docgen-cli — do not edit. Source: ${relPath} -->`
			const blocks = [stamp]

			const reliance = renderReliance(doc.displayName)
			if (reliance) {
				blocks.push(reliance)
			}

			if (props && props.length) {
				blocks.push('### Props')
				blocks.push(renderProps(props))
			}

			if (events && events.length) {
				blocks.push('### Events')
				blocks.push(renderEvents(events))
			}

			if (slots && slots.length) {
				blocks.push('### Slots')
				blocks.push(renderSlots(slots))
			}

			if (methods && methods.length) {
				blocks.push('### Methods')
				blocks.push(renderMethods(methods))
			}

			return blocks.join('\n\n') + '\n'
		},
	},
}

/**
 * Markdown-table-cell-safe text: collapse newlines, escape pipes, escape MDX braces.
 *
 * Any literal backslash present in the *source* is escaped first so a stray
 * `\` upstream can't combine with the `\|` we inject in the next step
 * (CodeQL js/incomplete-sanitization). The MDX-brace step then adds its own
 * `\{` / `\}` markers — those are intentional and must NOT be re-doubled,
 * so the source-backslash escape runs before escapeMdxBraces, not after.
 *
 * @param {string} text The cell text, straight from the docblock.
 */
function cell(text) {
	// Single-pass markdown-cell escape: backslash AND pipe both get
	// prefixed with a backslash in one substitution so CodeQL
	// (js/incomplete-sanitization) sees no asymmetry between the two.
	// This runs BEFORE escapeMdxBraces so the `\{` / `\}` markers MDX
	// needs verbatim aren't themselves re-escaped — escapeMdxBraces is
	// append-only on `{`/`}`/`<`/`>` characters and never touches
	// existing backslashes.
	const escaped = String(text || '').replace(/[\\|]/g, '\\$&')
	return escapeMdxBraces(escaped)
	// Strip CR before collapsing LF: on a Windows (CRLF) checkout the
	// extracted source of a multiline default carries \r\n, and a bare \r
	// surviving into the cell breaks the table row — the committer's
	// pre-commit regeneration then differs from CI's Linux output and
	// fails the freshness gate. With CRs stripped, both produce the same
	// bytes.
		.replace(/\r/g, '')
		.replace(/\n/g, ' ')
		.trim()
}

/**
 * Some SFCs in the codebase use `@event eventName Description text on same line`
 * (non-standard JSDoc). vue-docgen-api treats the whole "eventName Description"
 * as the event's `name`. Split on first whitespace so we get a clean name +
 * description.
 *
 * @param {string} rawName The event name as docgen read it, description included.
 */
function splitMashedEventName(rawName) {
	const m = rawName.match(/^([\w:-]+)\s+(.+)$/s)
	if (m) {
		return { name: m[1], extraDesc: m[2] }
	}
	return { name: rawName, extraDesc: '' }
}

function renderProps(props) {
	const rows = props.map((p) => {
		const name = `\`${p.name}\``
		const type = p.type ? `\`${String(p.type.name).replace(/\|/g, '&#124;')}\`` : '—'
		const required = p.required ? '✓' : ''
		const defaultValue = p.defaultValue ? `\`${cell(p.defaultValue.value)}\`` : '—'
		const desc = cell(p.description)
		return `| ${name} | ${type} | ${required} | ${defaultValue} | ${desc} |`
	})
	return [
		'| Name | Type | Required | Default | Description |',
		'|------|------|----------|---------|-------------|',
		...rows,
	].join('\n')
}

function renderEvents(events) {
	// Dedupe by clean name — vue-docgen-api emits a separate entry for each
	// template `$emit` site as well as the JSDoc tag. Keep the entry with the
	// richer description.
	const byName = new Map()
	for (const e of events) {
		const { name: cleanName, extraDesc } = splitMashedEventName(e.name)
		const desc = [e.description, extraDesc].filter(Boolean).join(' — ')
		const existing = byName.get(cleanName)
		if (!existing || (desc && desc.length > (existing.desc || '').length)) {
			byName.set(cleanName, { event: e, desc })
		}
	}
	const rows = [...byName.entries()].map(([cleanName, { event: e, desc }]) => {
		const name = `\`${cleanName}\``
		const payload = e.properties && e.properties.length
			? e.properties.map((p) => `\`${p.type.names ? p.type.names.join('\\|') : p.type.name}\``).join(', ')
			: '—'
		return `| ${name} | ${payload} | ${cell(desc)} |`
	})
	return [
		'| Name | Payload | Description |',
		'|------|---------|-------------|',
		...rows,
	].join('\n')
}

function renderSlots(slots) {
	// vue-docgen-api sometimes returns dynamic slot expressions (e.g.
	// "'column-' + col.key") as the slot name. Wrap in code; consumers can
	// override with hand-written narrative if a friendlier label is needed.
	const rows = slots.map((s) => {
		const name = `\`${String(s.name).replace(/\|/g, '&#124;')}\``
		const desc = cell(s.description)
		const bindings = s.bindings && s.bindings.length
			? s.bindings.map((b) => `\`${b.name}\``).join(', ')
			: '—'
		return `| ${name} | ${bindings} | ${desc} |`
	})
	return [
		'| Name | Bindings | Description |',
		'|------|----------|-------------|',
		...rows,
	].join('\n')
}

function renderMethods(methods) {
	const rows = methods.map((m) => {
		const name = `\`${m.name}\``
		const desc = cell(m.description)
		return `| ${name} | ${desc} |`
	})
	return [
		'| Name | Description |',
		'|------|-------------|',
		...rows,
	].join('\n')
}
