import { getLinkWithPicker } from '@nextcloud/vue/components/NcRichText'

/**
 * Open Nextcloud's link picker and answer the address the user chose.
 *
 * @return {Promise<string>} The address; rejects when the picker is closed.
 */
export function pickPlaceLink() {
	return getLinkWithPicker()
}
