/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Jest stand-in for src/l10n/loaders.js: every catalogue is at hand at once,
 * so registerTranslations() registers the reader's language synchronously, as
 * the Dutch rendering tests expect. The real lazy loaders are covered in
 * tests/l10n/lazyCatalogue.spec.js through jest.mock.
 */
const be = require('../../l10n/be.json')
const bg = require('../../l10n/bg.json')
const bs = require('../../l10n/bs.json')
const ca = require('../../l10n/ca.json')
const cs = require('../../l10n/cs.json')
const da = require('../../l10n/da.json')
const de = require('../../l10n/de.json')
const el = require('../../l10n/el.json')
const es = require('../../l10n/es.json')
const et = require('../../l10n/et.json')
const fi = require('../../l10n/fi.json')
const fr = require('../../l10n/fr.json')
const ga = require('../../l10n/ga.json')
const hr = require('../../l10n/hr.json')
const hu = require('../../l10n/hu.json')
const is = require('../../l10n/is.json')
const it = require('../../l10n/it.json')
const lb = require('../../l10n/lb.json')
const lt = require('../../l10n/lt.json')
const lv = require('../../l10n/lv.json')
const mk = require('../../l10n/mk.json')
const mt = require('../../l10n/mt.json')
const nb = require('../../l10n/nb.json')
const nl = require('../../l10n/nl.json')
const pl = require('../../l10n/pl.json')
const pt = require('../../l10n/pt.json')
const rm = require('../../l10n/rm.json')
const ro = require('../../l10n/ro.json')
const ru = require('../../l10n/ru.json')
const sk = require('../../l10n/sk.json')
const sl = require('../../l10n/sl.json')
const sq = require('../../l10n/sq.json')
const sr = require('../../l10n/sr.json')
const sv = require('../../l10n/sv.json')
const tr = require('../../l10n/tr.json')
const uk = require('../../l10n/uk.json')

const CATALOGUES = { be, bg, bs, ca, cs, da, de, el, es, et, fi, fr, ga, hr, hu, is, it, lb, lt, lv, mk, mt, nb, nl, pl, pt, rm, ro, ru, sk, sl, sq, sr, sv, tr, uk }

export function loadedCatalogue(lang) {
	return CATALOGUES[lang] ?? null
}

export async function loadCatalogue(lang) {
	return CATALOGUES[lang] ?? null
}
