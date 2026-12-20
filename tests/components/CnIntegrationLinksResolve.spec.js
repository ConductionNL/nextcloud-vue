/**
 * Manifest links in the personal settings Integrations section and in the
 * app navigation go through generateUrl(), so they work without pretty URLs,
 * and an integration link opens in a new tab (dossiq#5364).
 */
import { generateUrl } from '@nextcloud/router'
const fs = require('fs')
const path = require('path')
import CnAppNav from '../../src/components/CnAppNav/CnAppNav.vue'
import CnAppRoot from '../../src/components/CnAppRoot/CnAppRoot.vue'

describe('integration and navigation links', () => {
	it('send an instance path through generateUrl()', () => {
		expect(CnAppRoot.methods.integrationHref('/apps/openregister/#/avg')).toBe(generateUrl('/apps/openregister/#/avg'))
		expect(CnAppNav.methods.navHref('/apps/hermiq/ai-oversight')).toBe(generateUrl('/apps/hermiq/ai-oversight'))
	})

	it('never doubles an /index.php/ the manifest already wrote', () => {
		expect(CnAppRoot.methods.integrationHref('/index.php/settings/admin/dossiq')).not.toContain('index.php/index.php')
	})

	it('keep an absolute URL and an unresolvable value as written', () => {
		expect(CnAppNav.methods.navHref('https://example.org/docs')).toBe('https://example.org/docs')
		expect(CnAppNav.methods.navHref('relative/path')).toBe('relative/path')
	})

	it('opens an integration link in a new tab', () => {
		const sfc = fs.readFileSync(path.join(__dirname, '../../src/components/CnAppRoot/CnAppRoot.vue'), 'utf8')
		const at = sfc.indexOf(':href="integrationHref(entry.href)"')
		expect(at).toBeGreaterThan(-1)
		const tag = sfc.slice(at, sfc.indexOf('>', at))
		expect(tag).toContain('target="_blank"')
		expect(tag).toContain('rel="noopener noreferrer"')
	})
})
