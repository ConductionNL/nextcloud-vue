/**
 * SPDX-License-Identifier: EUPL-1.2
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 *
 * Types for `@conduction/nextcloud-vue/testing/performance`.
 */

/** One main page in `tests/performance/budget.json`. */
export interface PerfBudgetPage {
	name: string
	path: string
	ready?: string
	/** The page's own floor page, measured in the same run (e.g. a core settings page for an admin settings page). */
	floor?: string
	/** A restyled core page: its floor is the same page (or `floor`) with this app switched off, same run. */
	floorWithout?: string
}

/** A temporary exception: one page or one request, with a reason and an expiry. */
export interface PerfBudgetException {
	page?: string
	request?: string
	budgetMs: number
	/** Page exceptions only: ms the first useful content may add to the own floor page's first content (replaces the default 150). */
	firstContentAllowanceMs?: number
	reason: string
	expires: string
}

/** The contents of `tests/performance/budget.json`. */
export interface PerfBudget {
	app: string
	pages: PerfBudgetPage[]
	exceptions?: PerfBudgetException[]
	file?: string
}

export interface PerfLimit {
	/** The page's total limit: floor + allowance, or the flat run budget without a floor. */
	limitMs: number
	runBudgetMs: number
	floorMs: number | null
	/** What the page may add to the floor in this run; null without a floor. */
	allowanceMs: number | null
	firstContentLimitMs: number
	/** The own floor page's first content in this run, when the first-content limit follows it. */
	floorFirstContentMs: number | null
	exception: PerfBudgetException | null
	expired: PerfBudgetException | null
}

export interface PerfRequest {
	method: string
	url: string
	ms: number
}

export interface PerfPageResult {
	name: string
	path: string
	loads: number[]
	/** Median total full load. */
	medianMs: number | null
	/** First useful content (main-region LCP) per warm load. */
	firstContent: number[]
	firstContentMs: number | null
	failure: string | null
	slowest: PerfRequest[]
}

export interface PerfFloor {
	path: string
	medianMs: number | null
	loads: number[]
	firstContentMs: number | null
	source: 'measured' | 'PERF_FLOOR_MS'
	failure: string | null
	/** Set when the floor was measured with this app switched off. */
	withoutApp?: string
}

export interface PerfLoad {
	usableMs: number | null
	/** `page`: timed in the page by the usable recorder; `poll`: by the test's polling (a page without `addInitScript`). */
	usableSource?: 'page' | 'poll'
	firstContentMs: number | null
	firstContentSource?: 'main' | 'page'
	lcpMs: number | null
	fcpMs: number | null
	requests: PerfRequest[]
	pending: string[]
}

export interface PerfOptions {
	file?: string
	env?: Record<string, string | undefined>
	cwd?: string
}

export const PAGE_TARGET_MS: number
export const FLOOR_ALLOWANCE_MS: number
export const FIRST_CONTENT_TARGET_MS: number
export const FLOOR_PATH: string
export const API_TARGET_MS: number
export const BUDGET_FILE: string
export const DEFAULT_READY: string
export const BUSY_SELECTOR: string
export const IGNORED_REQUESTS: RegExp[]
/** The in-page paint recorder (script source) the perf spec installs before every measured document. */
export const PAINT_RECORDER: string
/** The in-page usable recorder the perf spec installs (once per ready selector) before every measured document. */
export function usableRecorder(config: { key: string, ready: string, busy: string, quietMs: number, ignored: string[] }): void
/** In the page: the usable time the recorder found, in ms from navigation start, or null after the timeout. */
export function awaitUsableInPage(arg: [string, number]): Promise<{ recorder: boolean, usableMs?: number | null }>

export function findBudgetFile(options?: PerfOptions): string
export function validateBudget(budget: unknown): string[]
export function loadBudget(options?: PerfOptions): PerfBudget
export function pageLimit(budget: PerfBudget, pageName: string, options?: { env?: Record<string, string | undefined>, now?: Date, floorMs?: number | null, floorFirstContentMs?: number | null }): PerfLimit
export function median(values: number[]): number
export function isTracked(request: { url(): string, resourceType(): string }): boolean
export function measureLoad(page: unknown, url: string, options?: { ready?: string, timeoutMs?: number, quietMs?: number, clock?: () => number }): Promise<PerfLoad>
export function measurePage(page: unknown, target: PerfBudgetPage, options?: { runs?: number, timeoutMs?: number, quietMs?: number, clock?: () => number }): Promise<PerfPageResult>
export function measureFloor(page: unknown, options?: { env?: Record<string, string | undefined>, runs?: number, timeoutMs?: number, clock?: () => number, cacheDir?: string, floorPath?: string, withoutApp?: string, fresh?: boolean }): Promise<PerfFloor>
export function withinLimits(result: PerfPageResult, limit: Partial<PerfLimit> & Pick<PerfLimit, 'limitMs'>): boolean
export function formatSummary(result: PerfPageResult, limit: Partial<PerfLimit> & Pick<PerfLimit, 'limitMs'>): string
export function formatFailure(result: PerfPageResult, limit: Partial<PerfLimit> & Pick<PerfLimit, 'limitMs' | 'expired'>): string

/**
 * Declare one test per page in the app's budget file. Pass Playwright's `test`.
 */
export interface PerfReading {
	result: PerfPageResult
	limit: PerfLimit
	floor?: PerfFloor
}
export function judgeWithRecheck(measureOnce: (options: { fresh: boolean }) => Promise<PerfReading>, options?: { recheck?: boolean }): Promise<{ first: PerfReading, second: PerfReading | null, passed: boolean }>
export function formatRecheckFailure(first: PerfReading, second: PerfReading | null): string
export function definePerformanceSpec(test: any, options?: PerfOptions): PerfBudget
