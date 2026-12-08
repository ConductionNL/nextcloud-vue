/**
 * The name the copy and bulk dialogs show for an item (dossiq#5822).
 */
import { shallowMount } from '@vue/test-utils'
import CnCopyDialog from '../../src/components/CnCopyDialog/CnCopyDialog.vue'
import CnMassActionDialog from '../../src/components/CnMassActionDialog/CnMassActionDialog.vue'
import CnMassCopyDialog from '../../src/components/CnMassCopyDialog/CnMassCopyDialog.vue'
import { itemDisplayName } from '../../src/utils/objectName.js'

const PERSON = { id: 'p-1', name: { givenNames: 'Albert', surname: 'Vogel' }, displayName: 'Albert Vogel' }
const COMPANY = { id: 'fc7b3ee8-12fa-492f-bf53-401f04ad4b4a', tradeName: 'Bakkerij Jansen', '@self': { id: 'fc7b3ee8-12fa-492f-bf53-401f04ad4b4a' } }

describe('itemDisplayName', () => {
	it('uses the named field when it holds text', () => {
		expect(itemDisplayName(COMPANY, 'tradeName')).toBe('Bakkerij Jansen')
		expect(itemDisplayName(PERSON, 'displayName')).toBe('Albert Vogel')
	})

	it('skips a structured field and never answers an object', () => {
		expect(itemDisplayName(PERSON, 'name')).toBe('Albert Vogel')
		expect(itemDisplayName(PERSON, 'title')).toBe('Albert Vogel')
	})

	it('reads @self.name before falling back to the id', () => {
		expect(itemDisplayName({ id: 'x-1', '@self': { name: 'Backend name' } }, 'title')).toBe('Backend name')
		expect(itemDisplayName({ id: 'x-2' }, 'title')).toBe('x-2')
		expect(itemDisplayName(null, 'title')).toBe('')
	})
})

describe('the copy and bulk dialogs name items by it', () => {
	it('CnMassCopyDialog shows and builds "Copy of <name>"', () => {
		const wrapper = shallowMount(CnMassCopyDialog, { props: { items: [PERSON], nameField: 'title' } })
		expect(wrapper.vm.getItemName(PERSON)).toBe('Albert Vogel')
		expect(wrapper.vm.getNewName(PERSON)).toBe('Copy of Albert Vogel')
	})

	it('CnCopyDialog fills the placeholder with the trade name', () => {
		const wrapper = shallowMount(CnCopyDialog, { props: { item: COMPANY, nameField: 'tradeName' } })
		expect(wrapper.vm.itemName).toBe('Bakkerij Jansen')
		expect(wrapper.vm.newName).toContain('Bakkerij Jansen')
		expect(wrapper.vm.newName).not.toContain('{name}')
	})

	it('CnMassActionDialog (bulk delete) lists the name, not JSON', () => {
		const wrapper = shallowMount(CnMassActionDialog, { props: { items: [PERSON], nameField: 'title' } })
		expect(wrapper.vm.getItemName(PERSON)).toBe('Albert Vogel')
	})
})
