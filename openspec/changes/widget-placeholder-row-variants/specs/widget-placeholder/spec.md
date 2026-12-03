# Delta: widget-placeholder

## MODIFIED Requirements

### Requirement: A list waits in rows led by its own column

A widget SHALL be able to declare `placeholder` as `dated`, `marked` or `timed` (or `{ shape, count }` with one of
them), besides the shapes of `widget-placeholder-shape`. `CnWidgetPlaceholder` SHALL draw each as rows at the 44 px
pitch: `dated` as a date bone (`__date`), a line and a short line; `marked` as a bar the row's height (`__mark`), a line
and a short line; `timed` as a time bone (`__time`) and one line. The server markup and `css/widget-placeholder.css`
SHALL draw the same.

#### Scenario: A dated list waits in dated rows

- GIVEN a `CnWidgetPlaceholder` with shape `dated` in a content area 220 px high
- WHEN it renders
- THEN it draws 5 rows, each a date bone, a line and a short line, and no icon square

#### Scenario: An agenda waits in timed rows

- GIVEN a `CnWidgetPlaceholder` with shape `timed`
- WHEN it renders
- THEN each row is a time bone and one line
