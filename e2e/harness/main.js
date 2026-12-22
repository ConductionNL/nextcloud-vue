// CnFlowDetail and the flow store are Pinia-backed, so the harness needs a
// pinia instance to mount them at all.
import { createPinia } from 'pinia'
/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * Entry point for the Playwright e2e harness. Provides minimal `t`/`n` globals
 * (the Nextcloud l10n mixin is absent outside a real NC runtime) and mounts the
 * demo App.
 *
 * VUE 3 BOOTSTRAP. This was still the Vue 2 form — `import Vue from 'vue'`,
 * `Vue.prototype.t = …`, `new Vue({ render }).$mount('#app')` — after the
 * library moved to Vue 3. Vue 3 has no default export, so the harness failed at
 * module evaluation with
 *
 *     SyntaxError: The requested module '.../deps/vue.js' does not provide an
 *     export named 'default'
 *
 * …and the page rendered nothing, so EVERY spec in this suite failed at its
 * first `toBeVisible`. A harness that cannot boot reports no failure of its
 * own; it just makes every spec look broken, which is a strong disincentive to
 * add one.
 */
import { createApp } from 'vue'
import App from './App.vue'

// Nextcloud CSS custom properties so the harness reflects real theming
// (the library styles everything with var(--color-*) tokens).
import '../../styleguide/nextcloud-tokens.css'
// The library's global patch stylesheet — a consuming app gets this through
// `src/css/index.css`. It carries the modal stacking baseline, so the harness
// needs it for any spec that measures how something stacks against a dialog.
import '../../src/css/patches.css'
// The context menu is positioned by a stylesheet, not by inline styles:
// `context-menu.css` transforms the popper to the cursor. A consuming app
// gets it through `src/css/index.css`; without it here the menu opened and
// stayed parked at its off-screen -9999px trigger, which reads in a spec as
// "the menu never opened".
import '../../src/css/context-menu.css'

// Minimal l10n shims so library components that call the global `t`/`n` render.
function t(app, text, vars) {
	return vars
		? String(text).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`))
		: text
}
const n = (app, s, p, count) => (count === 1 ? s : p)

// The files browser bar (?filesbar=1) mounts on its own, outside App.vue.
const filesBar = typeof window !== 'undefined' && /[?&]filesbar=/.test(window.location.search)
// The journey review (?journeyreview=1) mounts on its own too: CnJourney resumed on its review step.
const journeyReview = typeof window !== 'undefined' && /[?&]journeyreview=/.test(window.location.search)
let root = App
if (filesBar) {
	root = (await import('./FilesBarHarness.vue')).default
} else if (journeyReview) {
	root = (await import('./JourneyReviewHarness.vue')).default
} else if (/[?&]kpifamily=/.test(window.location.search)) {
	// The four one-number widgets side by side (?kpifamily=1), nextcloud-vue#3225.
	root = (await import('./KpiFamilyHarness.vue')).default
} else if (/[?&]manifesti18n=/.test(window.location.search)) {
	// A whole app from a Dutch manifest with English labels (?manifesti18n=1).
	root = (await import('./ManifestI18nHarness.vue')).default
} else if (/[?&]indexcalendar=/.test(window.location.search)) {
	// The index page's calendar view mode (?indexcalendar=1).
	root = (await import('./IndexCalendarHarness.vue')).default
} else if (/[?&]indexscan=/.test(window.location.search)) {
	// The index page's scan field opening a record, and its code widget (?indexscan=1).
	root = (await import('./IndexScanHarness.vue')).default
}
const app = createApp(root)
app.use(createPinia())

// A ROUTER, FOR ONE SCENARIO ONLY (?runlink=1).
//
// The run deep link is a claim about NAVIGATION: clicking a run must route to
// the flow with the run in the query, and the flow page must open that run. A
// stubbed $router would let that pass on a push that never routed, so this
// scenario needs the real one.
//
// It is installed behind the flag rather than globally because every other
// spec in this suite runs without a router today, and adding one would change
// 37 spec files' environment to serve one of them. Hash history keeps the
// harness reachable at `/` while still putting `?run=` where a spec can read
// it back off the URL.
if (typeof window !== 'undefined' && window.location.search.includes('runlink')) {
	const { createRouter, createWebHashHistory } = await import('vue-router')
	const { default: CnPageRenderer } = await import('../../src/components/CnPageRenderer/CnPageRenderer.vue')

	// The destination is CnPageRenderer on a `type: "flow"` page, not
	// CnFlowDetail directly: the renderer is the layer a real app routes
	// through, and it is where the manifest's page type is resolved.
	const manifest = {
		version: '1.0.0',
		menu: [],
		pages: [{ id: 'FlowDetail', route: '/flows/:id', type: 'flow', title: 'Flow', config: { app: 'openregister' } }],
	}

	app.use(createRouter({
		history: createWebHashHistory(),
		routes: [
			{ path: '/', name: 'Home', component: { template: '<p data-testid="runlink-home">No flow open.</p>' } },
			{
				path: '/flows/:id',
				name: 'FlowDetail',
				component: CnPageRenderer,
				props: () => ({ manifest }),
			},
		],
	}))
}
// The manifest label lookup (?manifesti18n=1): the routes come from the
// manifest's pages and mount CnPageRenderer, as `mountCnApp` does in an app.
if (typeof window !== 'undefined' && /[?&]manifesti18n=/.test(window.location.search)) {
	const { createRouter, createWebHashHistory } = await import('vue-router')
	const { default: CnPageRenderer } = await import('../../src/components/CnPageRenderer/CnPageRenderer.vue')
	const { buildManifestRoutes } = await import('../../src/utils/buildManifestRoutes.js')
	const { MANIFEST } = await import('./manifestI18nManifest.js')
	// NcContent teleports its skip links to #skip-actions, which Nextcloud's page carries.
	const skip = document.createElement('div')
	skip.id = 'skip-actions'
	document.body.prepend(skip)
	app.use(createRouter({
		history: createWebHashHistory(),
		routes: buildManifestRoutes(MANIFEST, { component: CnPageRenderer }),
	}))
}
// A router for the round-3 pixel-gap scenarios too (?pixgaps3=nav|greeting):
// the menu claim is about what vue-router calls active, and the greeting's
// view switch only renders with a router to follow. Hash history, so a spec
// sets the address with `#/cases?caseType=woo`.
if (typeof window !== 'undefined' && /[?&]pixgaps3=(nav|greeting)/.test(window.location.search)) {
	const { createRouter, createWebHashHistory } = await import('vue-router')
	const page = { render: () => null }
	app.use(createRouter({
		history: createWebHashHistory(),
		routes: [
			{ path: '/', name: 'Dashboard', component: page },
			{ path: '/queue', name: 'Queue', component: page },
			{ path: '/cases', name: 'Cases', component: page },
			{ path: '/board', name: 'Board', component: page },
		],
	}))
}
// The navigation against board AppZijbalk (?screensnav=1): the entries route
// by name, so the Dashboard entry is the active route as it is on the board.
if (typeof window !== 'undefined' && /[?&]screensnav=/.test(window.location.search)) {
	const { createRouter, createWebHashHistory } = await import('vue-router')
	const page = { render: () => null }
	const names = ['Dashboard', 'Mine', 'Queue', 'Requests', 'Contacts', 'Appointments', 'People', 'Organisations', 'Help']
	app.use(createRouter({
		history: createWebHashHistory(),
		routes: names.map((name, i) => ({ path: i === 0 ? '/' : '/' + name.toLowerCase(), name, component: page })),
	}))
}
// The portal dashboard and accounts boards (?ptlistcard=1, ?ptaccounts=1): a
// row link needs a router to be an <a> at all.
if (typeof window !== 'undefined' && /[?&](ptlistcard|ptaccounts)=/.test(window.location.search)) {
	const { createRouter, createWebHashHistory } = await import('vue-router')
	const page = { render: () => null }
	app.use(createRouter({
		history: createWebHashHistory(),
		routes: [
			{ path: '/', name: 'Dashboard', component: page },
			{ path: '/requests/:id', name: 'AccessRequest', component: page },
			{ path: '/accounts/:id', name: 'AccountDetail', component: page },
		],
	}))
}
// The header Actions menu scenarios (?l7=header-menu-<name>): a navigate
// entry is an in-app link only when the router can resolve its route, and the
// claim is that clicking it routes, so these need the real router.
if (typeof window !== 'undefined' && /[?&]l7=header-menu-/.test(window.location.search)) {
	const { createRouter, createWebHashHistory } = await import('vue-router')
	const page = { render: () => null }
	app.use(createRouter({
		history: createWebHashHistory(),
		routes: [
			{ path: '/', name: 'Meetings', component: page },
			{ path: '/calendar', name: 'MeetingCalendar', component: page },
			{ path: '/agenda', name: 'LongTermAgenda', component: page },
		],
	}))
}
// The tabs widget's header link (?l7=l18-tabs-...): the link is a router link
// and the claim is that clicking it routes, so it needs the real router.
if (typeof window !== 'undefined' && /[?&]l7=l18-tabs-/.test(window.location.search)) {
	const { createRouter, createWebHashHistory } = await import('vue-router')
	const page = { render: () => null }
	app.use(createRouter({
		history: createWebHashHistory(),
		routes: [
			{ path: '/', name: 'Receivables', component: page },
			{ path: '/receivables', name: 'AccountsReceivable', component: page },
			{ path: '/payment-requests', name: 'PaymentRequests', component: page },
		],
	}))
}
// The index page's scan (?indexscan=1): the page puts the code in the address
// through `$router.replace`, so the claim needs the real router.
if (typeof window !== 'undefined' && /[?&]indexscan=/.test(window.location.search)) {
	const { createRouter, createWebHashHistory } = await import('vue-router')
	app.use(createRouter({
		history: createWebHashHistory(),
		routes: [{ path: '/', name: 'Devices', component: { render: () => null } }],
	}))
}
// Vue 3's replacement for Vue.prototype.
app.config.globalProperties.t = t
app.config.globalProperties.n = n
window.t = t

app.mount('#app')
