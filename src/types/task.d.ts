/** CalDAV task priority levels (mapped from iCal 0-9 range). */
export type TTaskPriority = 'urgent' | 'high' | 'normal' | 'low'

/** CalDAV task status values (the VTODO source). */
export type TVtodoStatus = 'needs-action' | 'in-process' | 'completed' | 'cancelled'

/** The six CMMN human-task states of an OpenRegister flow task. */
export type TFlowTaskState = 'available' | 'enabled' | 'active' | 'suspended' | 'completed' | 'terminated'

/** Task status: a flow task's CMMN state, or a VTODO status on the legacy source. */
export type TTaskStatus = TFlowTaskState | TVtodoStatus

/** A lifecycle verb the server says the caller may invoke on a task. */
export type TTaskVerb = 'claim' | 'unclaim' | 'reassign' | 'complete' | 'cancel'

/**
 * OpenRegister Task entity type.
 *
 * The registry's tasks surfaces read flow tasks by object
 * (`GET /api/flow-tasks?objectUuid=`); a direct mounter may still read the
 * linked VTODOs (`source="vtodo"`), normalised to the same shape.
 */
export interface TTask {
	id: string
	uid?: string
	calendarId?: string
	taskUri?: string
	title: string
	description?: string
	reference?: string
	objectUuid?: string
	deadline?: string | null
	daysText?: string
	/** Server-derived on a flow task; never computed by the client there. */
	isOverdue?: boolean
	isCompleted?: boolean
	priority: TTaskPriority
	status: TTaskStatus
	/** The assignee's user id; absent on a pooled task. */
	assignee?: string | null
	/** The groups a pooled task is offered to. */
	candidateGroups?: string[]
	/** The verbs the caller may invoke; a surface offers exactly these. */
	can?: TTaskVerb[]
	created?: string
	updated?: string
}
