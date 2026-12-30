/**
 * Tests for the manifest `connectors` block (ADR-024, REQ-DIC-002).
 *
 * An app lists the connector adapters it ships, one entry per adapter, with
 * a fixed minimum field set. The block is optional; an entry missing a
 * required field is refused, naming the entry's id and the field.
 */

import v2Schema from '../../src/schemas/app-manifest-v2.schema.json'
import { CONNECTOR_REQUIRED_FIELDS, validateManifestV2 } from '../../src/utils/validateManifest.js'

const V2_SCHEMA_URL = 'https://raw.githubusercontent.com/ConductionNL/nextcloud-vue/main/src/schemas/app-manifest-v2.schema.json'

/**
 * A complete data-infrastructure connector entry.
 *
 * @return {object} Connector entry.
 */
function s3Entry() {
	return {
		id: 'data-infra-s3',
		category: 'data-infra',
		subCategory: 'objectstore',
		adapterClass: 'OCA\\Integriq\\Service\\Adapter\\DataInfra\\S3Adapter',
		label: 'S3-compatible object storage',
		icon: 'Bucket',
		authModes: ['aws-sigv4'],
		capabilities: ['read', 'write', 'bulk-export'],
		rateLimits: { requestsPerSecond: null, burst: null, dailyQuota: null },
		pollingMode: 'pull',
		schemaDiscovery: 'none',
		documentationUrl: 'https://docs.aws.amazon.com/AmazonS3/latest/API/Welcome.html',
	}
}

/**
 * Build a minimal valid v2 manifest carrying the supplied connectors block.
 *
 * @param {Array<object>} connectors The connectors block under test.
 * @return {object} Complete v2 manifest.
 */
function manifestWithConnectors(connectors) {
	return { $schema: V2_SCHEMA_URL, version: '2.10.0', menu: [], pages: [], connectors }
}

describe('connectors block (REQ-DIC-002)', () => {
	it('a manifest without connectors validates', () => {
		const result = validateManifestV2({ $schema: V2_SCHEMA_URL, version: '2.10.0', menu: [], pages: [] })
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('a complete entry validates', () => {
		const result = validateManifestV2(manifestWithConnectors([s3Entry()]))
		expect(result.errors).toEqual([])
		expect(result.valid).toBe(true)
	})

	it('an entry missing authModes is refused, naming the entry id and the field', () => {
		const entry = s3Entry()
		delete entry.authModes
		const result = validateManifestV2(manifestWithConnectors([entry]))
		expect(result.valid).toBe(false)
		expect(result.errors).toContain('connectors[data-infra-s3]: missing required field "authModes"')
	})

	it.each([
		'id',
		'category',
		'subCategory',
		'adapterClass',
		'label',
		'icon',
		'capabilities',
		'rateLimits',
		'pollingMode',
		'schemaDiscovery',
		'documentationUrl',
	])('an entry missing %s is refused', (field) => {
		const entry = s3Entry()
		delete entry[field]
		const result = validateManifestV2(manifestWithConnectors([entry]))
		expect(result.valid).toBe(false)
		expect(result.errors).toContain(`connectors[${field === 'id' ? '0' : 'data-infra-s3'}]: missing required field "${field}"`)
	})

	it('an unknown auth mode is refused', () => {
		const result = validateManifestV2(manifestWithConnectors([{ ...s3Entry(), authModes: ['password'] }]))
		expect(result.valid).toBe(false)
	})

	it('an unknown polling mode is refused', () => {
		const result = validateManifestV2(manifestWithConnectors([{ ...s3Entry(), pollingMode: 'sometimes' }]))
		expect(result.valid).toBe(false)
	})

	it('rate limits need all three keys', () => {
		const result = validateManifestV2(manifestWithConnectors([{ ...s3Entry(), rateLimits: { burst: 10 } }]))
		expect(result.valid).toBe(false)
	})

	it('an adapter class that is not a fully qualified name is refused', () => {
		const result = validateManifestV2(manifestWithConnectors([{ ...s3Entry(), adapterClass: 'S3Adapter' }]))
		expect(result.valid).toBe(false)
	})

	it('the validator names the same required fields as the schema', () => {
		expect(CONNECTOR_REQUIRED_FIELDS).toEqual(v2Schema.properties.connectors.items.required)
	})

	it('two entries with the same id are refused', () => {
		const result = validateManifestV2(manifestWithConnectors([s3Entry(), s3Entry()]))
		expect(result.valid).toBe(false)
		expect(result.errors).toContain('connectors[1]/id: "data-infra-s3" must be unique within connectors[]')
	})
})
