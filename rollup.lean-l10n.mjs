/**
 * Point the library's own `@nextcloud/l10n` imports at `src/utils/leanL10n.js`,
 * which gives the same answers but runs DOMPurify only on translations that
 * hold markup (see that module). Imported by BOTH rollup configs.
 *
 * Rollup asks `external` about the raw import before any plugin resolves it,
 * so the configs' `external` must say no for these imports
 * ({@link isLeanL10nRedirect}); the plugin then resolves them to the module.
 * The module's own import of `@nextcloud/l10n` stays external, so the
 * consumer still bundles its one copy of the package.
 */
import path from 'path'
import { fileURLToPath } from 'url'

const LEAN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'src/utils/leanL10n.js')

/**
 * Whether an import of `id` from `importer` goes to the lean module.
 *
 * @param {string} id The import source.
 * @param {string|undefined} importer The importing file.
 * @return {boolean} True for a library file importing `@nextcloud/l10n`.
 */
export function isLeanL10nRedirect(id, importer) {
	return id === '@nextcloud/l10n' && typeof importer === 'string' && path.resolve(importer) !== LEAN
}

/**
 * The rollup plugin that resolves those imports to the lean module.
 *
 * @return {object} The plugin.
 */
export function leanL10n() {
	return {
		name: 'lean-l10n',
		resolveId(source, importer) {
			return isLeanL10nRedirect(source, importer) ? LEAN : null
		},
	}
}
