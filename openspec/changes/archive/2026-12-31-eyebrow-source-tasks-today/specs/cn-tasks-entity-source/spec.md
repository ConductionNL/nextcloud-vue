# cn-tasks-entity-source Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [eyebrow-source-tasks-today](../../)

## ADDED Requirements

### Requirement: The tasks card can show only today's tasks

With `content.dueWithin: "today"` CnTasksWidget SHALL list only the open tasks due by the end of the current day in the
reader's time zone, overdue tasks included, and SHALL leave out a task without a deadline. Its count SHALL state how
many tasks it kept.

#### Scenario: The tasks card shows today's tasks

- GIVEN the library `tasks` side-panel card with `content.dueWithin: "today"`
- WHEN the reader has 3 open tasks, 1 due today and 2 due next week
- THEN the card lists that 1 task

### Requirement: The empty tasks card can carry a title

With `content.emptyTitle` CnTasksWidget SHALL draw that title, through the host translate function, above the empty
line whenever it lists no task. Without it the empty state SHALL stay one line.

#### Scenario: The empty tasks card has a title

- GIVEN the same card with `content.emptyTitle` and no task due today
- WHEN the page loads
- THEN the card shows that title above `emptyText` and the view-all link
