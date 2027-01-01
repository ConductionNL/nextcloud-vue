## ADDED Requirements

### Requirement: A view can be offered by the reader's role without a request

A page view MAY carry `visibleIf`, the test a menu entry takes, against the manifest runtime. The page MUST decide it without a request, MUST offer the view only when it holds, and MUST NOT offer it when the manifest has no runtime data. When a view carries both `visibleIf` and `visibleWhen`, the page MUST offer it only when both hold, and MUST NOT read its `visibleWhen` when `visibleIf` fails. A view without `visibleIf` MUST behave as before.

#### Scenario: A view shown by the user's role needs no request
- **GIVEN** a dashboard page whose view declares `visibleIf` on `user.primaryRole`
- **WHEN** the page opens for a user whose role matches
- **THEN** the view is offered without any condition request, and its widgets' reads start in the first wave

#### Scenario: A view hidden by the user's role
- **GIVEN** the same view, also carrying a `visibleWhen`
- **WHEN** a user whose role does not match opens the page
- **THEN** the view is not offered and its `visibleWhen` is not read

#### Scenario: Existing visibleWhen views keep working
- **GIVEN** views with `visibleWhen` on an endpoint and no `visibleIf`
- **WHEN** the page opens
- **THEN** each condition is read and only the views whose condition holds are offered
