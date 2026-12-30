# board-stepper-one-line Delta: wizard-dialog

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [board-stepper-one-line](../../)

## ADDED Requirements

### Requirement: The board stepper keeps one row

In the board look CnStepper SHALL draw every step on one row and SHALL NOT wrap. When the row is too narrow the connectors SHALL shrink first (to 8px), then the step labels SHALL truncate with an ellipsis; the full label stays readable to assistive technology.

#### Scenario: a narrow stepper

- **GIVEN** the board look is on and the stepper row is narrower than its steps
- **WHEN** it renders
- **THEN** every step stays on one row, the connectors shrink to 8px first, then the labels truncate with an ellipsis and keep their full text for assistive technology

