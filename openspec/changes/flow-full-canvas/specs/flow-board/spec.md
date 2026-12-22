# flow-board

## ADDED Requirements

### Requirement: A flow page can be laid out as a full canvas

A flow page with `config.layout: "full"` SHALL let the canvas fill the content area. The heading (path, title, state, the Active switch next to the title, one meta line) SHALL float top left; the view switch, Save and a More menu (Check, Test, Export as JSON, Share, the runs) SHALL float top right. There SHALL be no palette column and no side panel toggle. The inspector SHALL float right only while a step, a test result, the runs or the share panel are open. An issued webhook key SHALL be shown once in its trigger's panel, and that trigger SHALL be selected when the key is issued.

#### Scenario: The inspector appears only with a selection

- **GIVEN** a flow page with `layout: "full"` and no step selected
- **WHEN** the author selects a step
- **THEN** the inspector SHALL float on the right with that step's settings
- **AND** closing it SHALL remove it from the page

@e2e exclude Asserted at the component edge in tests/components/CnFlowBoardFullLayout.spec.js; the browser walkthrough runs in OpenRegister after the release.

#### Scenario: Export as JSON downloads the export API's document

- **GIVEN** a saved flow on a full canvas
- **WHEN** the author chooses Export as JSON in the More menu
- **THEN** the page SHALL fetch `GET /api/flows/export?ids=<uuid>` and save the document as a `.json` file named after the flow

@e2e exclude Asserted in tests/components/CnFlowBoardFullLayout.spec.js and tests/utils/downloadJson.spec.js.

### Requirement: A step is added where it goes on a full canvas

On a floating canvas every line and every step nothing follows yet (except an end step) SHALL carry a "+". Activating it SHALL open the docked step picker aimed at that place, with a context line saying where the step goes. Choosing a card SHALL place the step there as one undoable change: on a line the line is split and its first half keeps its exit, label and condition; after a step the new step is wired from it. A card dragged out of the picker and dropped on a line, a "+" or an empty spot SHALL land at that place. An empty flow SHALL show a "Begin with a trigger" card. Redo SHALL take back an undo until the next edit.

#### Scenario: A step placed on a line keeps the condition on the first half

- **GIVEN** a line from A to B that leaves A's `yes` exit
- **WHEN** the author places a step X on that line
- **THEN** the flow SHALL hold A to X on the `yes` exit and X to B
- **AND** one undo SHALL restore the line from A to B

@e2e exclude Asserted in tests/utils/flowStepSplit.spec.js and tests/composables/useFlowStoreInsertStep.spec.js.

#### Scenario: The docked picker is usable from the keyboard

- **GIVEN** the docked step picker aimed at a line
- **WHEN** the author types in its search and presses Enter
- **THEN** the first match that is not locked SHALL be placed on that line
- **AND** Esc SHALL close the picker without placing anything

@e2e exclude Asserted in tests/dialogs/CnFlowStepPickerDocked.spec.js.
