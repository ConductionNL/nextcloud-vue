import axios from '@nextcloud/axios'
import { getLanguage, register } from '@nextcloud/l10n'
import en from '../../l10n/en.json'
import { applyAxiosDefaults } from '../utils/axiosDefaults.js'
import { applyOpenRegisterApiVersioning } from '../utils/axiosDefaults.js'
import { applyOpenRegisterListReadBatching } from '../utils/axiosDefaults.js'
import { applyUserLanguageHeader } from '../utils/axiosDefaults.js'
import { applyFailedRequestRecording } from '../utils/recentErrors.js'
import { loadCatalogue, loadedCatalogue } from './loaders.js'

const APP_NAME = 'nextcloud-vue'

/** Whether this page registered the translations already. */
let registered = false

/**
 * A bundle's plurals, keyed the way @nextcloud/l10n looks them up.
 *
 * 🔴 EVERY PLURAL IN THIS LIBRARY WAS UNTRANSLATED, for every app and every
 * language. The catalogs store plurals as `singular -> [one, many]`, but
 * `translatePlural()` looks them up in the registered translations under the
 * identifier `_<singular>_::_<plural>_`, and only `bundle.translations` was
 * ever registered. So `n('nextcloud-vue', '%n day', '%n days', 2)` found
 * nothing and fell back to the English source, silently, while the Dutch
 * forms sat in nl.json unread.
 *
 * The English plural msgid is not stored in a locale's own entry, only the
 * translated forms are, so it is recovered from the English catalog, which is
 * the source of truth for every key. An entry with no English counterpart
 * cannot be keyed and is skipped rather than guessed at.
 *
 * @param {object} bundle A locale bundle with an optional `plurals` block.
 * @return {object} Identifier-keyed plural entries, ready to register.
 */
export function pluralEntries(bundle) {
	const entries = {}
	for (const [singular, forms] of Object.entries(bundle.plurals ?? {})) {
		const englishPlural = en.plurals?.[singular]?.[1]
		if (!englishPlural || !Array.isArray(forms)) {
			continue
		}
		entries[`_${singular}_::_${englishPlural}_`] = forms
	}
	return entries
}

/**
 * The key the build-time merge writes into an app's browser catalogue
 * (`l10n/<lang>.js`) when that catalogue also carries the library's strings.
 */
export const LIBRARY_MARKER = '__nextcloud-vue-l10n__'

/**
 * The app's own catalogue as Nextcloud already loaded it for the reader's
 * language, when the build merged the library's strings into it.
 *
 * @param {string|undefined} appId The app whose page this is.
 * @return {object|null} The catalogue, or null when the app was not migrated.
 */
export function mergedAppCatalogue(appId) {
	if (typeof appId !== 'string' || appId === '') {
		return null
	}
	const entries = globalThis._oc_l10n_registry_translations?.[appId]
	if (!entries || !Object.hasOwn(entries, LIBRARY_MARKER)) {
		return null
	}
	return entries
}

/**
 * A catalogue's translations and identifier-keyed plurals, ready to register.
 *
 * @param {object} bundle A `{ translations, plurals }` catalogue.
 * @return {object} The entries.
 */
function catalogueEntries(bundle) {
	return { ...bundle.translations, ...pluralEntries(bundle) }
}

/**
 * Register the current language's translations, plurals included.
 *
 * With `appId`, an app whose build merged the library's strings into its own
 * `l10n/<lang>.js` (marked with LIBRARY_MARKER) has them registered for the
 * library straight from what Nextcloud already loaded, so nothing bundled is
 * read. Without it, or for an app not migrated yet, the reader's catalogue is
 * fetched as its own chunk (English needs none), so only that one language is
 * downloaded. Strings drawn before it arrives read English; await the returned
 * promise to mount after it.
 *
 * @param {object} [options] Options.
 * @param {string} [options.appId] The app whose page this is.
 * @return {Promise<void>|null} While the reader's catalogue is still on its way, a promise
 *   that settles once it is registered (mount after it: t() is not reactive); null when
 *   the strings are registered already.
 */
export function registerTranslations(options = {}) {
	let ready = null
	const merged = mergedAppCatalogue(options?.appId)
	if (merged) {
		register(APP_NAME, merged)
	} else {
		const lang = (getLanguage() || 'en').split(/[-_]/)[0]
		const bundle = lang === 'en' ? en : loadedCatalogue(lang)
		if (bundle) {
			register(APP_NAME, catalogueEntries(bundle))
		} else {
			// Only the reader's language is fetched, as its own chunk: an app not
			// migrated yet no longer ships every catalogue to every reader.
			ready = loadCatalogue(lang)
				.then((loaded) => register(APP_NAME, catalogueEntries(loaded ?? en)))
				.catch(() => register(APP_NAME, catalogueEntries(en)))
		}
	}
	registered = true
	// The one bootstrap call every app makes: also spare its HTTP client axios 1.21's cookie wait,
	// and send its OpenRegister calls to the versioned paths when the instance serves them.
	applyAxiosDefaults()
	// ...ask for the user's Nextcloud language, so translatable values read as the page does.
	applyUserLanguageHeader()
	applyOpenRegisterApiVersioning()
	// ...and its OpenRegister list reads of one task as one request, where the instance serves the batch.
	applyOpenRegisterListReadBatching()
	// ...and remember its failed requests, which a bug report can include.
	applyFailedRequestRecording(axios)
	return ready
}

/**
 * Register the translations unless this page already did. For a component that
 * can be an entry's only library surface, such as an admin settings page, so
 * its strings read in the user's language even when the app never called
 * `registerTranslations()`. Does nothing where `@nextcloud/l10n` offers no
 * `register` or `getLanguage`, as in a test that mocks only `translate`.
 */
export function ensureTranslations() {
	if (!registered && typeof register === 'function' && typeof getLanguage === 'function') {
		registerTranslations()
	}
}
