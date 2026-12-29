// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// CnFlowDetail, floating canvas — after the steps and lines of the open flow
// are replaced by another flow's, every line's "+" sits at its line's label
// point, so no step covers it and it can be clicked
// (ConductionNL/nextcloud-vue#3787, integriq flow-draft-isolation).

import { expect, test } from '@playwright/test'

// An end step closes the flow and has no exit port, so a line may only leave a
// step of another type; `m` is one.
const step = (id, x, type = 'openregister.end') => ({ id, type, x, y: 160, config: {} })

test('after a switch to another flow every line plus sits at its line midpoint', async ({ page }) => {
	await page.goto('/?flow=1&floating=1')
	await page.locator('[data-testid="flow-box"]').waitFor()

	await page.evaluate((nodes) => {
		const store = window.__cnFlowStore
		store.flow.nodes = nodes
		store.flow.edges = [{ id: 'e1', from: 'a', to: 'n' }]
	}, [step('a', 80, 'openregister.trigger-manual'), step('n', 520)])
	await expect(page.locator('.cn-flow-node')).toHaveCount(2)

	await page.evaluate((nodes) => {
		const store = window.__cnFlowStore
		store.flow.nodes = nodes
		store.flow.edges = [{ id: 'e1', from: 'a', to: 'm', title: 'start' }, { id: 'e2', from: 'm', to: 'n', title: 'start' }]
	}, [step('a', 80, 'openregister.trigger-manual'), step('m', 300, 'openregister.action'), step('n', 520)])
	await expect(page.locator('.cn-flow-node')).toHaveCount(3)
	await expect(page.locator('[data-testid="flow-edge-plus"]')).toHaveCount(2)

	const gaps = await page.evaluate(() => {
		const centres = [...document.querySelectorAll('.cn-flow-edge__layer')].map((layer) => {
			const box = layer.getBoundingClientRect()
			return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
		})
		const mids = [...document.querySelectorAll('.vue-flow__edge-path')].map((path) => {
			const point = path.getPointAtLength(path.getTotalLength() / 2)
			const matrix = path.getScreenCTM()
			return { x: matrix.a * point.x + matrix.c * point.y + matrix.e, y: matrix.b * point.x + matrix.d * point.y + matrix.f }
		})
		return mids.map((mid) => Math.min(...centres.map((c) => Math.hypot(c.x - mid.x, c.y - mid.y))))
	})

	// Under a step: the centre of the "+" lies inside a step's box.
	const covered = await page.evaluate(() => {
		const boxes = [...document.querySelectorAll('.cn-flow-node')].map((node) => node.getBoundingClientRect())
		return [...document.querySelectorAll('[data-testid="flow-edge-plus"]')].filter((button) => {
			const box = button.getBoundingClientRect()
			const x = box.x + box.width / 2
			const y = box.y + box.height / 2
			return boxes.some((node) => x >= node.left && x <= node.right && y >= node.top && y <= node.bottom)
		}).length
	})

	expect(covered).toBe(0)
	expect(gaps).toHaveLength(2)
	for (const gap of gaps) {
		expect(gap).toBeLessThan(4)
	}
})
