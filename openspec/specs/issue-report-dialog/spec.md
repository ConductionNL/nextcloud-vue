# issue-report-dialog Specification

## Purpose

"Report a bug" and "Request a feature" in the shared actions menu open a dialog before the forge's issue form. The user describes the problem, picks which data to include, reads a redacted preview of exactly what is sent, and is told that the report becomes public on the forge and needs an account there. Only then does the prefilled issue form open, in a new tab.

## Requirements

### Requirement: Report a bug and Request a feature open a dialog first

`CnActionsMenu` SHALL render Report a bug and Request a feature as buttons that open `CnIssueReportDialog`, not as links to the forge. A host that passes an explicit `reportBugUrl` SHALL keep a plain link. A host listener that calls `preventDefault()` on `@request-feature` SHALL stop the dialog from opening. Closing the dialog SHALL return focus to the menu trigger.

#### Scenario: a user chooses Report a bug in a widget menu

- **GIVEN** a widget under CnAppRoot with the repo `ConductionNL/pipelinq`
- **WHEN** the user chooses Report a bug
- **THEN** the issue report dialog opens with the bug fields, and no forge page opens
- @e2e exclude {component behaviour; asserted by tests/components/CnActionsMenu.spec.js "opens the issue report dialog for Report a bug"}

#### Scenario: a host handles Request a feature itself

- **GIVEN** a host listener that calls `preventDefault()` on `@request-feature`
- **WHEN** the user chooses Request a feature
- **THEN** the dialog does not open
- @e2e exclude {component behaviour; asserted by tests/components/CnActionsMenu.spec.js "does not open the dialog when a host prevents request-feature"}

### Requirement: The bug report offers page, environment and app data

The bug dialog SHALL offer four checkboxes: Page and widget, Environment, and Installed apps and versions ticked by default, and Errors and logs unticked. Installed apps SHALL come from OpenRegister's `GET /apps/openregister/api/support/diagnostics` and SHALL be asked only while a box that needs them is ticked. When the endpoint is absent or refuses, the dialog SHALL include only the current app and say so. The feature dialog SHALL offer Page and widget and App version only.

#### Scenario: defaults of the bug dialog

- **GIVEN** the bug dialog opens
- **THEN** Page and widget, Environment and Installed apps are ticked, and Errors and logs is not
- @e2e exclude {component behaviour; asserted by tests/dialogs/CnIssueReportDialog.spec.js "ticks page, environment and apps, not logs"}

#### Scenario: the diagnostics endpoint is absent

- **GIVEN** an instance whose OpenRegister answers 404 on the diagnostics endpoint
- **WHEN** the bug dialog opens
- **THEN** the preview lists only the current app and the library, and the dialog says the server does not share its app list
- @e2e exclude {component behaviour; asserted by tests/dialogs/CnIssueReportDialog.spec.js "falls back to the current app when the endpoint is absent"}

### Requirement: The bug report can carry recent errors and logs

The library SHALL keep the last ten failed requests (method, cleaned path, status, request id) and the last ten browser errors in memory. Ticking Errors and logs SHALL add them to the report. For an admin it SHALL also ask OpenRegister's `GET /apps/openregister/api/support/log` for the server log lines of those request ids.

#### Scenario: an admin includes errors and logs

- **GIVEN** an admin with a failed request carrying request id `abc123`
- **WHEN** the admin ticks Errors and logs
- **THEN** the log endpoint is asked for `abc123` and its lines appear in the Logs field
- @e2e exclude {component behaviour; asserted by tests/dialogs/CnIssueReportDialog.spec.js "asks the server log for an admin who ticks errors and logs"}

### Requirement: The report is redacted before it leaves the browser

Every free text in the report SHALL be masked: email addresses, the current user's id and display name, IP addresses, object UUIDs, and tokens and secrets (long hex or base64 strings, `token=`, `password=` and `secret=` values, bearer credentials). The preview SHALL show the masked text.

#### Scenario: a description holds an email address and a token

- **GIVEN** a description `mail jan@example.nl, token=abc123`
- **THEN** the preview reads `mail [email], token=[redacted]`
- @e2e exclude {pure function; asserted by tests/utils/redact.spec.js}

### Requirement: The prefilled link maps the report onto the issue form

On GitHub the link SHALL target the issue-form template and fill one parameter per field: `description`, `environment` and `logs` for a bug; `problem`, `who-benefits`, `app`, `page` and `surface` for a feature. A field with nothing to say SHALL NOT be sent. The link SHALL stay under 7,500 characters: logs are shortened first, with a `(truncated)` note, and the user's own text is never cut.

#### Scenario: nothing ticked

- **GIVEN** a bug report with a description and no box ticked
- **THEN** the link carries `template`, `title` and `description` only
- @e2e exclude {pure function; asserted by tests/utils/issueReport.spec.js "sends no field for an unticked group"}

#### Scenario: long logs

- **GIVEN** logs that would make the link 20,000 characters long
- **THEN** the link is at most 7,500 characters, the logs end in `(truncated)`, and the description is whole
- @e2e exclude {pure function; asserted by tests/utils/issueReport.spec.js "shortens logs first and keeps the description whole"}

### Requirement: The dialog warns before it forwards

The dialog SHALL say that the user continues on the forge in a new tab, needs an account there and must be signed in, and that what they send is public. It SHALL announce this through a polite live region. It SHALL tell the user to add a screenshot in the forge form, by pasting or dragging. The primary button "Continue to GitHub" SHALL open the prefilled link in a new tab and SHALL be disabled while the description is empty.

#### Scenario: the user continues

- **GIVEN** the bug dialog with a description
- **WHEN** the user presses Continue to GitHub
- **THEN** the prefilled link opens in a new tab with `noopener` and the dialog closes
- @e2e exclude {component behaviour; asserted by tests/dialogs/CnIssueReportDialog.spec.js "opens the prefilled link in a new tab and closes"}
