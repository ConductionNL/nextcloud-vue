/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * vue3-apexcharts is loaded with the first chart on a page, not with the
 * bundle that imports CnChartWidget, so a page without charts never fetches it.
 *
 * While the page is still loading it is fetched after the window's load event
 * (at most LOAD_WAIT_CAP_MS later): its chunk and first draw take ~80 ms of
 * main thread, and a script still pending holds the load event, which the
 * page's own last reads (Nextcloud's notifications) wait for.
 */

/** Longest a chart waits for the window's load event before it loads anyway. */
export const LOAD_WAIT_CAP_MS = 1500

let component = null
let pending = null

/**
 * The vue3-apexcharts component once it has loaded, otherwise null.
 *
 * @return {object|null} The component.
 */
export function loadedApexCharts() {
	return component
}

/**
 * Resolves once the window has loaded (or LOAD_WAIT_CAP_MS passed), after the
 * other load listeners ran.
 *
 * @return {Promise<void>} Settles when the chart may load.
 */
function afterPageLoad() {
	if (typeof window === 'undefined' || typeof document === 'undefined' || document.readyState === 'complete') {
		return Promise.resolve()
	}
	return new Promise((resolve) => {
		let timer = null
		const go = () => {
			window.removeEventListener('load', go)
			clearTimeout(timer)
			setTimeout(resolve, 0)
		}
		window.addEventListener('load', go)
		timer = setTimeout(go, LOAD_WAIT_CAP_MS)
	})
}

/**
 * Load the vue3-apexcharts component once for every chart on the page.
 *
 * @return {Promise<object|null>} The component, or null when it failed to load.
 */
export function loadApexCharts() {
	if (component) {
		return Promise.resolve(component)
	}
	if (!pending) {
		pending = afterPageLoad()
			.then(() => import('vue3-apexcharts'))
			.then((mod) => {
				component = mod.default || mod
				return component
			})
			.catch((error) => {
				pending = null
				// eslint-disable-next-line no-console
				console.error('[CnChartWidget] vue3-apexcharts could not be loaded', error)
				return null
			})
	}
	return pending
}
