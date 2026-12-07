/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * roadmapImagePolicy: keep only relative images in a roadmap issue body.
 *
 * An issue author can put a tracking pixel in a body
 * (`<img src="https://tracker.example/pixel.gif">`) that leaks every viewer's
 * IP, headers and timing to that origin on each roadmap render. The shared
 * `SAFE_MARKDOWN_DOMPURIFY_CONFIG` allows `https:` image sources (wiki pages
 * may want them), and a `data:` source loses its `src` but keeps an empty
 * `<img>`. This removes, from already-sanitised HTML, every `<img>` whose
 * `src` is missing, protocol-bearing (`https:`, `data:`, ...) or
 * protocol-relative (`//host`), plus `<picture>`, `<source>` and SVG
 * `<image>`. A relative `src` (`./a.png`, `/images/b.svg`, `c.png`) stays.
 *
 * @module utils/roadmapImagePolicy
 * @spec openspec/specs/features-roadmap-component/spec.md
 */

/**
 * Whether an image source is relative to the page (no scheme, no host).
 *
 * @param {string|null} src The `src` attribute value.
 * @return {boolean} True for a relative source.
 */
export function isRelativeImageSource(src) {
	if (typeof src !== 'string') {
		return false
	}
	const value = src.trim()
	if (value === '' || value.startsWith('//') || value.startsWith('\\')) {
		return false
	}
	return !/^[a-z][a-z0-9+.-]*:/i.test(value)
}

/**
 * Strip every non-relative image from sanitised HTML.
 *
 * @param {string} html HTML that already went through DOMPurify.
 * @return {string} The same HTML without external, data: or src-less images.
 */
export function stripNonRelativeImages(html) {
	if (typeof html !== 'string' || html === '' || typeof document === 'undefined') {
		return typeof html === 'string' ? html : ''
	}
	if (!/<(img|picture|source|image)\b/i.test(html)) {
		return html
	}
	const template = document.createElement('template')
	template.innerHTML = html
	template.content.querySelectorAll('picture, source, image').forEach((node) => node.remove())
	template.content.querySelectorAll('img').forEach((img) => {
		if (!isRelativeImageSource(img.getAttribute('src'))) {
			img.remove()
		}
	})
	return template.innerHTML
}
