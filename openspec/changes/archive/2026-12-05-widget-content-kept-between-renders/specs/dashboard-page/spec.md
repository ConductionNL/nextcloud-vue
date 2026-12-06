# dashboard-page Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [widget-content-kept-between-renders](../../)

## ADDED Requirements

### Requirement: A widget keeps its content object between renders

A dashboard page SHALL hand a registry widget the same `content` object and the same listeners on every render while the
widget's stored content, the page's config and the reader's language are unchanged, so a page render does not re-render
a widget whose input did not change. When a value of the content changed, the widget SHALL get content with the new value.

#### Scenario: a board dashboard without widget actions re-renders

- GIVEN a board-look dashboard with `showWidgetActions: false` and a list widget without `allowCreate`
- WHEN the page renders again because its title changed
- THEN the list widget receives the same `content` object, with `allowCreate: false`
- AND the list widget does not render again

#### Scenario: the content changed in place

- GIVEN the same dashboard
- WHEN the list widget's stored `schema` is changed in place
- THEN the widget receives content with the new `schema` and `allowCreate: false`
