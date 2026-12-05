/**
 * The JS half of a leaf must carry the server descriptor's id (ADR-066,
 * OpenRegister change app-leaf-provider-registration): the server announces
 * its leaves in the OCS capabilities (`openregister.integrations.leaves`),
 * and `registerIntegration()` is the render surface of the same leaf, keyed
 * by the same id.
 *
 * @spec openspec/changes/app-leaf-provider-registration/tasks.md
 */
import { getCapabilities as ncGetCapabilities } from '@nextcloud/capabilities'

/**
 * The leaves the server announces, or null when the capability is not there
 * (OpenRegister absent, an older version, or no capabilities on the page).
 *
 * @param {() => object} [getCapabilities] Capabilities accessor (injectable for tests).
 * @return {Array<object>|null} The leaf descriptors.
 */
export function readServerLeaves(getCapabilities) {
	const accessor = typeof getCapabilities === 'function' ? getCapabilities : ncGetCapabilities
	let caps
	try {
		caps = accessor()
	} catch {
		return null
	}
	const leaves = caps?.openregister?.integrations?.leaves
	return Array.isArray(leaves) ? leaves : null
}

/**
 * Why a JS registration does not match the server's leaf, or null when it
 * does or nothing can be said. A registration matches when the server
 * announces a leaf with its id. It is a mismatch when the server announces
 * leaves for the same `requiredApp` and none of them carries the id. A
 * registration whose app announces no leaf is a plain JS integration and is
 * left alone.
 *
 * @param {object} descriptor The JS descriptor passed to `registerIntegration()`.
 * @param {Array<object>|null} leaves The server's leaves.
 * @return {string|null} The reason, or null.
 */
export function leafIdMismatch(descriptor, leaves) {
	if (!Array.isArray(leaves) || !descriptor || typeof descriptor.id !== 'string') {
		return null
	}
	if (leaves.some((leaf) => leaf && leaf.id === descriptor.id)) {
		return null
	}
	const app = descriptor.requiredApp
	if (typeof app !== 'string' || app === '') {
		return null
	}
	const declared = leaves.filter((leaf) => leaf && leaf.requiredApp === app).map((leaf) => String(leaf.id))
	if (declared.length === 0) {
		return null
	}
	return `JS leaf id '${descriptor.id}' is not the server's: it declares ${app}'s leaf as '${declared.join("', '")}'. `
		+ 'The JS registration must use the server descriptor id, or the two halves of the leaf never meet.'
}
