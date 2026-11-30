# transition-header-action Delta: transition-header-action

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [transition-header-action](../../)

## Purpose

Let a page offer a record's lifecycle moves as header buttons, declared by the page or by the record's own context.

## ADDED Requirements

### Requirement: A header action can move the record through its lifecycle

A header action of type `transition` SHALL name its move by `to` (the target state) or `transition` (one or more action keys). It SHALL read the record's `/available-actions` at most once per record and SHALL be hidden while no offered move matches. When the matching move is `blocked` the action SHALL be shown disabled, with the guard's sentence as its reason. Taking it SHALL POST OpenRegister's `/transition` for that move, the endpoint a stage click uses, then toast and send `cn:page:refresh`. A refusal SHALL be shown and SHALL leave the record unchanged.

#### Scenario: A move that is open

- **GIVEN** a case in "In behandeling" and an action `{ type: "transition", label: "Inschrijving bevestigen", to: "<ingeschreven>" }`
- **WHEN** `/available-actions` offers a move to that state
- **THEN** the button shows, and clicking it moves the case to "Ingeschreven" and refreshes the page

#### Scenario: A move that is blocked

- **WHEN** the move is offered but blocked because a required document is missing
- **THEN** the button shows disabled, with the guard's sentence

#### Scenario: A move that is not offered

- **WHEN** no offered move leads to the action's state (the case is already past it, or the reader may not write)
- **THEN** the button is not shown

### Requirement: A transition action can ask for a reason

When the action declares `reason` (`true` or `{ field?, label?, required?, placeholder? }`), or the move declares inputs of its own (such as a closing result), the action SHALL first open one dialog that asks for all of them. The reason SHALL be sent as the move's `comment` input, or as `field` when given. A required reason SHALL block confirming while empty. Without any input to ask, the move SHALL be taken at once.

#### Scenario: Refusing asks why

- **GIVEN** an action `{ label: "Weigeren", to: "<geweigerd>", reason: { label: "Grond voor weigering", required: true } }`
- **WHEN** the user clicks it
- **THEN** a dialog asks for the ground and the move's result, and the move is sent with the ground as its comment

### Requirement: A record can declare its transition actions

`CnDetailPage` prop `transitionActionsFrom` SHALL read, like a `visibleWhen` field, a list of `{ id, label, to | transition, reason?, icon?, successMessage? }` from the record's context and SHALL add each valid entry as a header action of type `transition`. An entry without an id, a label or a move SHALL be skipped, and an id the page declares itself SHALL keep the page's action. Record data SHALL NOT create actions of any other type. `quickActionsFrom` and `primaryActionFrom` SHALL be able to name these ids.

#### Scenario: A case type names its buttons

- **GIVEN** a case page with `transitionActionsFrom: "@context.caseType.transitionActions"` and `primaryActionFrom: "@context.caseType.primaryAction"`
- **WHEN** the case type declares `ask-supplement`, `refuse` and `confirm-registration`, with `confirm-registration` as primary
- **THEN** the header shows the first two as actions and "Inschrijving bevestigen" as the primary button
