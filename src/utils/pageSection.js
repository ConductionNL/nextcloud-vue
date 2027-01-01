/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * pageSection: open a detail page on the widget a link names.
 *
 * A link such as a notification's "Open publication" can carry
 * `?section=<widget id>` (OpenRegister's object-detail `section`). The page
 * scrolls that widget into view once it has rendered.
 *
 * @module utils/pageSection
 */

const SECTION_ID = /^[a-z0-9][a-z0-9-]{0,63}$/

/**
 * The section a route names, or '' when it names none or an invalid one.
 *
 * @param {object|null|undefined} route The current route.
 * @return {string} The widget id.
 */
export function routeSection(route) {
	const value = route && route.query ? route.query.section : undefined
	return typeof value === 'string' && SECTION_ID.test(value) ? value : ''
}

/**
 * The element that shows a widget on the page, or null when it is not rendered (yet).
 *
 * A body-grid widget sits in the grid cell of its layout entry; a band widget
 * carries its own test id.
 *
 * @param {Element|null|undefined} root The page element.
 * @param {string} section The widget id.
 * @param {Array<{id: (string|number), widgetId: string}>} layout The page's layout.
 * @return {Element|null} The element.
 */
export function sectionElement(root, section, layout) {
	if (!root || typeof root.querySelector !== 'function' || section === '') {
		return null
	}
	const placed = (Array.isArray(layout) ? layout : []).find((item) => item && item.widgetId === section)
	if (placed && placed.id !== undefined && placed.id !== null) {
		const cell = root.querySelector(`[gs-id="${String(placed.id)}"]`)
		if (cell) {
			return cell
		}
	}
	return root.querySelector(`[data-testid="cn-detail-page-band-${section}"]`)
}

/**
 * Scroll the named widget into view once it is rendered, trying a few times
 * while the page and its grid are still building.
 *
 * @param {function(): (Element|null)} findElement Returns the element, or null while it is not there.
 * @param {object} [options] Options.
 * @param {number} [options.tries] How often to look.
 * @param {number} [options.delay] Milliseconds between looks.
 * @param {function(function(): void, number): *} [options.wait] Schedules the next look (defaults to setTimeout).
 * @return {Promise<boolean>} Whether the widget was scrolled into view.
 */
export function scrollToSection(findElement, { tries = 20, delay = 150, wait = setTimeout } = {}) {
	return new Promise((resolve) => {
		const look = (left) => {
			const element = findElement()
			if (element && typeof element.scrollIntoView === 'function') {
				element.scrollIntoView({ block: 'start', behavior: 'smooth' })
				resolve(true)
				return
			}
			if (left <= 1) {
				resolve(false)
				return
			}
			wait(() => look(left - 1), delay)
		}
		look(tries)
	})
}
