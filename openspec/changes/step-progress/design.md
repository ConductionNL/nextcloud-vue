# Design: step-progress

## One model, three renderers

`utils/stepProgress.js` decides each step's state; the cell, the header chip and the stages widget all call it, so a
step reads the same in a list, a header and a strip.

- `stepStates(steps, currentId, { missedWhenSkipped })`: the current step is `current`; a step the row marks missed
  is `missed`; a step before the current one is `done`, or `missed` when `missedWhenSkipped` is on and it has no reached
  date; a later step is `todo`, or `missed` once its `deadline` passed (a date-only deadline runs to the end of its day).
- `stepSummary(states)`: position (1-based, 0 without a current step), count, current step, missed steps.

The step rows come from the stages widget's own source grammar (`stagesEndpoint` field names, `normalizeStages`), so an
app that already configures a stages widget copies the block. `normalizeStages` gains two optional fields:
`missedField` and `deadlineField`.

## Data in a list

A table cell cannot hold a page-level request, so `CnStepProgress` reads its `stepsSource` through
`fetchEndpointSource`, whose cache is shared and dedupes identical requests: rows of one case type that ask the type's
url send one request. A url per row (`?case=@objectId`) is one request per row, which is the price of per-case reached
dates (needed for `missedWhenSkipped`). `stepsSource.field` reads the steps from a list on the record instead, for an
app that keeps them there.

## Accessibility

The dots are `aria-hidden`; one sentence ("Step 4 of 5, current step: Inschrijving, missed: Deponering") is screen
reader text and the tooltip. The visible label adds "· 1 missed" and the stages widget writes "Missed" beside a missed
step and draws a cross in the dot strip, so no state rests on colour alone (WCAG 1.4.1).

## Theming

Colours are CSS variables with Nextcloud defaults: `--cn-step-progress-{done,current,missed,todo}`,
`--cn-stages-bar-missed`, `--cn-stages-missed`. Dots are straight, radius 0.
