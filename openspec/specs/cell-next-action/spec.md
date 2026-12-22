# cell-next-action Specification

## Purpose

A table cell can show the action a row asks for next, chosen by configured rules. Created by archiving change cell-next-action.

## Requirements

### Requirement: a cell can show the row's next action

A cell with `widget: "nextAction"` MUST show as its label the `label` of the first `widgetProps.rules` entry whose `when` holds for the row (an entry without `when` always holds), through the host's translate with `{field}` tokens filled from the row. Without a matching rule it MUST show the cell's own value, and nothing when that is empty. It MUST link to the rule's `route`/`params` or `href`, else to `widgetProps`' own, with `{field}` tokens filled from the row; an unsafe href MUST draw the label as plain text. A click MUST NOT reach the row.

#### Scenario: a case paused on the applicant
- GIVEN rules "Rappel sturen" when `pauseWaitingOn` is not empty, then "Signaal aan het OM" when `deadline` is before `@today`
- AND a paused case past its deadline
- THEN the cell shows "Rappel sturen"

#### Scenario: no rule applies
- GIVEN rules that all have a condition, none of which holds, and an empty value
- THEN the cell is empty

#### Scenario: a rule with its own target
- GIVEN a rule with `href: "/escalate/{id}"` that applies to row `b2`
- THEN the button links to `/escalate/b2`
