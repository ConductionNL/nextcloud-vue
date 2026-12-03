const barrel = require('../../src/components/index.js')
/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnEmailLinkDialog is part of the package root, so an app can register the
 * dialog that links a mail to an object (pipelinq's EmailLinkDialog modal).
 */
const root = require('../../src/index.js')
const CnEmailLinkDialogSfc = require('../../src/components/CnEmailLinkDialog/CnEmailLinkDialog.vue').default

describe('CnEmailLinkDialog is exported', () => {
	for (const [label, mod] of [['package root', root], ['components barrel', barrel]]) {
		it(`${label} exports CnEmailLinkDialog`, () => {
			expect(mod.CnEmailLinkDialog).toBe(CnEmailLinkDialogSfc)
		})
	}
})
