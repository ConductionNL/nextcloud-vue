/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V. <info@conduction.nl>
 * SPDX-License-Identifier: EUPL-1.2
 */
import { downloadJson, jsonFileName } from '../../src/utils/downloadJson.js'

describe('downloadJson', () => {
	it('names the file after the title', () => {
		expect(jsonFileName('Jira sync: nightly')).toBe('jira-sync-nightly.json')
		expect(jsonFileName('Zaak afhandelen')).toBe('zaak-afhandelen.json')
		expect(jsonFileName('  ')).toBe('export.json')
	})

	it('saves the document through a temporary link and frees it', () => {
		URL.createObjectURL = jest.fn(() => 'blob:x')
		URL.revokeObjectURL = jest.fn()
		const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

		downloadJson({ flows: [] }, 'My flow')

		expect(click).toHaveBeenCalledTimes(1)
		expect(click.mock.contexts[0].download).toBe('my-flow.json')
		expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x')
		expect(document.querySelector('a[download]')).toBeNull()
		click.mockRestore()
	})
})
