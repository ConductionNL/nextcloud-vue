# chart-bar-list-norm Specification

## Purpose

TBD - created by archiving change chart-bar-norm-fill-visible. Update Purpose after archive.

## Requirements

### Requirement: A bar past the norm is drawn in a visible tone colour
A bar list row past its norm SHALL fill its bar with the theme's ELEMENT tone colour (`--color-element-warning`, or
`--color-element-error` for the error tone), falling back to `--color-warning` / `--color-error` only where the element
colours are not defined, so the bar meets WCAG 1.4.11 non-text contrast against its track.

#### Scenario: over the norm on Nextcloud 34
- GIVEN a bar list with `barNorm: { value: 5 }` and a row of 6,5
- WHEN it renders on Nextcloud 34 with the default theme
- THEN that row's bar fill is `--color-element-warning`, not the pale #FFEEC5

### Requirement: a bar list can show a norm

A `bar-list` chart with `barNorm` MUST draw every row whose value is past the norm (greater than it, or smaller with `direction: 'below'`) with its bar and its value in the `tone` colour (`warning` by default, or `error`), and MUST draw a mark on each track at the norm's position. The norm MUST be read from `valuePath` in the endpoint answer when one is given. The full track MUST stand for at least the norm, so the mark lies on the track. Without `barNorm` the bar list MUST stay unchanged.

#### Scenario: lead time per case type against a norm of 5 working days
- GIVEN rows of 1.2, 4.1 and 6.5 and `barNorm: { value: 5 }`
- THEN only the 6.5 row is drawn in the warning colour
- AND each track carries a mark at 5 / 6.5 of its width

#### Scenario: a norm above every value
- GIVEN rows of 2 and 3 and `barNorm: { value: 5 }`
- THEN no row is in the warning colour and the mark sits at the end of each track

#### Scenario: a norm read from the endpoint
- GIVEN an endpoint answer with `summary.normDays: 5` and `barNorm: { valuePath: 'summary.normDays' }`
- THEN the norm is 5

### Requirement: an endpoint series can be scaled

An `endpointSource` series with a `scale` MUST multiply each of its values by that number before it is drawn.

#### Scenario: working hours shown as working days
- GIVEN an endpoint row with `avgWorkingHours: 27.2` and `series: [{ path: 'avgWorkingHours', scale: 0.125 }]`
- THEN the bar's value is 3.4

### Requirement: A bar list row can be judged by a figure beside its value

A `bar-list` chart whose `barNorm` names a `comparePath` MUST judge each row by the number at the same index in that list of the endpoint answer, instead of by its drawn value, and MUST draw no norm mark on the tracks. The norm MUST NOT widen the tracks' scale either: the bars keep the scale of their own values. A row whose entry is missing or empty MUST NOT be drawn past the norm. Without `comparePath` the norm MUST behave as before.

#### Scenario: complaints per category, red when risen by more than half
- GIVEN rows of 4, 9 and 2 complaints, `barNorm: { value: 50, comparePath: "byCategory.risePercent", tone: "error" }` and an answer whose `byCategory.risePercent` is 100, 12 and empty
- THEN only the first row is drawn in the error colour, although the second has the most complaints
- AND no track carries a norm mark
- AND the longest bar, 9, fills its track (the norm 50 does not set the scale)
