# action-buttons

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [action-error-outline](../../changes/archive/2026-12-05-action-error-outline/), [action-visible-follows-workspace](../../changes/archive/2026-12-05-action-visible-follows-workspace/)

## Purpose

Let a declared action be a red action that is not the main one, the way the boards draw a reversal.

## Requirements

### Requirement: An action can be an outlined red button

An action entry with `variant: "error-outline"` SHALL render as a secondary button with a red border and red text on the
main background, with its icon. `variant: "error"` SHALL stay the filled red button.

#### Scenario: Reverse a payment

- **GIVEN** a facts card with the action Reverse, `variant: "error-outline"` and the icon Undo
- **WHEN** the card is drawn
- **THEN** Reverse is a white button with a red border, red text and the Undo icon

### Requirement: An action's workspace condition follows the workspace

When an action in CnActionButtons carries a `visibleWhen` that reads the page workspace (`{ workspace: "<key>", op, value }`), the action SHALL show or hide again whenever that workspace changes, also after the page has mounted.

#### Scenario: PqWerkplekKlant, the call starts

- **GIVEN** the werkplek header with "Contact vastleggen" carrying `visibleWhen: { workspace: "callActive", op: "neq", value: true }`
- **WHEN** a call starts after the page has mounted
- **THEN** "Contact vastleggen" leaves the header
- **AND** it comes back when the call ends
