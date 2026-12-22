import { getLanguage, register } from '@nextcloud/l10n'
import be from '../../l10n/be.json'
import bg from '../../l10n/bg.json'
import bs from '../../l10n/bs.json'
import ca from '../../l10n/ca.json'
import cs from '../../l10n/cs.json'
import da from '../../l10n/da.json'
import de from '../../l10n/de.json'
import el from '../../l10n/el.json'
import en from '../../l10n/en.json'
import es from '../../l10n/es.json'
import et from '../../l10n/et.json'
import fi from '../../l10n/fi.json'
import fr from '../../l10n/fr.json'
import ga from '../../l10n/ga.json'
import hr from '../../l10n/hr.json'
import hu from '../../l10n/hu.json'
import is from '../../l10n/is.json'
import it from '../../l10n/it.json'
import lb from '../../l10n/lb.json'
import lt from '../../l10n/lt.json'
import lv from '../../l10n/lv.json'
import mk from '../../l10n/mk.json'
import mt from '../../l10n/mt.json'
import nb from '../../l10n/nb.json'
import nl from '../../l10n/nl.json'
import pl from '../../l10n/pl.json'
import pt from '../../l10n/pt.json'
import rm from '../../l10n/rm.json'
import ro from '../../l10n/ro.json'
import ru from '../../l10n/ru.json'
import sk from '../../l10n/sk.json'
import sl from '../../l10n/sl.json'
import sq from '../../l10n/sq.json'
import sr from '../../l10n/sr.json'
import sv from '../../l10n/sv.json'
import tr from '../../l10n/tr.json'
import uk from '../../l10n/uk.json'
import { applyAxiosDefaults } from '../utils/axiosDefaults.js'
import { applyOpenRegisterApiVersioning } from '../utils/axiosDefaults.js'
import { applyOpenRegisterListReadBatching } from '../utils/axiosDefaults.js'
import { applyUserLanguageHeader } from '../utils/axiosDefaults.js'

// One entry per locale the Conduction fleet targets (the keepiq locale set).
// Only en and nl are anywhere near complete; the others carry what has been
// translated so far, and every key they lack falls back to the English source
// string at t() time — so a sparse catalog is strictly better than none.
const BUNDLES = {
	be,
	bg,
	bs,
	ca,
	cs,
	da,
	de,
	el,
	en,
	es,
	et,
	fi,
	fr,
	ga,
	hr,
	hu,
	is,
	it,
	lb,
	lt,
	lv,
	mk,
	mt,
	nb,
	nl,
	pl,
	pt,
	rm,
	ro,
	ru,
	sk,
	sl,
	sq,
	sr,
	sv,
	tr,
	uk,
}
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
 * Register the current language's translations, plurals included.
 */
export function registerTranslations() {
	const lang = (getLanguage() || 'en').split(/[-_]/)[0]
	const bundle = BUNDLES[lang] ?? BUNDLES.en
	register(APP_NAME, { ...bundle.translations, ...pluralEntries(bundle) })
	registered = true
	// The one bootstrap call every app makes: also spare its HTTP client axios 1.21's cookie wait,
	// and send its OpenRegister calls to the versioned paths when the instance serves them.
	applyAxiosDefaults()
	// ...ask for the user's Nextcloud language, so translatable values read as the page does.
	applyUserLanguageHeader()
	applyOpenRegisterApiVersioning()
	// ...and its OpenRegister list reads of one task as one request, where the instance serves the batch.
	applyOpenRegisterListReadBatching()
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
