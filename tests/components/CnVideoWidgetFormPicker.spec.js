/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 *
 * CnVideoWidgetForm: a video in Nextcloud Files is chosen with the file picker,
 * not typed as a numeric file id (#3251).
 */

import { FilePickerClosed, getFilePickerBuilder } from '@nextcloud/dialogs'
import { flushPromises, shallowMount } from '@vue/test-utils'
import CnVideoWidgetForm from '@/components/CnVideoWidgetForm/CnVideoWidgetForm.vue'

jest.mock('@nextcloud/dialogs', () => {
	class FilePickerClosed extends Error {}
	const builder = {
		setMultiSelect: jest.fn(() => builder),
		allowDirectories: jest.fn(() => builder),
		setMimeTypeFilter: jest.fn(() => builder),
		addButton: jest.fn(() => builder),
		build: jest.fn(() => ({ pickNodes: builder.pickNodes })),
		pickNodes: jest.fn(),
	}
	return { FilePickerClosed, getFilePickerBuilder: jest.fn(() => builder), builder }
})

const { builder } = jest.requireMock('@nextcloud/dialogs')

describe('CnVideoWidgetForm file picker (#3251)', () => {
	it('takes the chosen video\'s id and link, on videos only', async () => {
		builder.pickNodes.mockResolvedValueOnce([{ fileid: 4711, basename: 'Welkom.mp4', path: '/Video/Welkom.mp4' }])
		const wrapper = shallowMount(CnVideoWidgetForm, { propsData: {} })
		await wrapper.vm.chooseFile()
		await flushPromises()

		expect(getFilePickerBuilder).toHaveBeenCalled()
		expect(builder.setMimeTypeFilter.mock.calls[0][0]).toContain('video/mp4')
		expect(wrapper.vm).toMatchObject({ fileId: 4711, videoUrl: '/f/4711', sourceType: 'nc-file', pickedName: 'Welkom.mp4' })
		const content = wrapper.emitted('update:content').at(-1)[0]
		expect(content).toMatchObject({ fileId: 4711, sourceType: 'nc-file' })
	})

	it.each([
		['https://cloud.example.org/f/123', 123],
		['https://cloud.example.org/index.php/f/123', 123],
		['/apps/files/files/88?dir=/Video&openfile=true', 88],
		['/index.php/apps/files/?dir=/Video&fileid=42', 42],
	])('reads the file id from a pasted Files link %s, with no id box to fill', (url, id) => {
		const wrapper = shallowMount(CnVideoWidgetForm, { propsData: {} })
		wrapper.vm.onUrlInput(url)
		expect(wrapper.vm.fileId).toBe(id)
		expect(wrapper.vm.validate()).toEqual([])
		expect(wrapper.html()).not.toContain('Nextcloud file ID')
	})

	it('asks for the video itself when a Files link names no file', () => {
		const wrapper = shallowMount(CnVideoWidgetForm, { propsData: {} })
		wrapper.vm.onUrlInput('/apps/files/?dir=/Video')
		expect(wrapper.vm.fileId).toBeNull()
		expect(wrapper.vm.validate()[0]).toContain('names no file')
	})

	it('keeps a hand-typed file id only with the stored link it belongs to', () => {
		const stored = '/apps/files/?dir=/Video'
		const wrapper = shallowMount(CnVideoWidgetForm, { propsData: { editingWidget: { content: { videoUrl: stored, fileId: 77 } } } })
		wrapper.vm.onUrlInput('/index.php/apps/files/?dir=/Video&openfile=true')
		expect(wrapper.vm.fileId).toBe(77)
		expect(wrapper.vm.validate()).toEqual([])

		wrapper.vm.onUrlInput('/apps/files/?dir=/Videos')
		expect(wrapper.vm.fileId).toBeNull()
		expect(wrapper.vm.validate()[0]).toContain('names no file')

		wrapper.vm.onUrlInput('https://www.youtube.com/watch?v=abc123def45')
		expect(wrapper.vm.fileId).toBeNull()

		wrapper.vm.onUrlInput(stored)
		expect(wrapper.vm.fileId).toBe(77)
		expect(wrapper.vm.validate()).toEqual([])
	})

	it.each([
		['/f/77', '/apps/files/?dir=/Videos'],
		['/apps/files/?dir=/Video&fileid=77', '/apps/files/?dir=/Videos'],
		['/apps/files/?dir=/Video&fileid=77', '/apps/files/?dir=/Video'],
	])('asks for the video again when %s is replaced by %s, which names no file', (stored, url) => {
		const wrapper = shallowMount(CnVideoWidgetForm, { propsData: { editingWidget: { content: { videoUrl: stored, fileId: 77 } } } })
		wrapper.vm.onUrlInput(url)
		expect(wrapper.vm.fileId).toBeNull()
		expect(wrapper.vm.validate()[0]).toContain('names no file')
	})

	it('changes nothing when the picker is closed', async () => {
		builder.pickNodes.mockRejectedValueOnce(new FilePickerClosed())
		const wrapper = shallowMount(CnVideoWidgetForm, { propsData: {} })
		await wrapper.vm.chooseFile()
		expect(wrapper.vm.fileId).toBeNull()
		expect(wrapper.vm.pickError).toBe('')
		expect(wrapper.emitted('update:content')).toBeFalsy()
	})
})
