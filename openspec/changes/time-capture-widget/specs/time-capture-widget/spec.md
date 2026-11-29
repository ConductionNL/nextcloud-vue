# time-capture-widget

## ADDED Requirements

### Requirement: Start, Pause and Stop run one timer

The `CnTimeCapture` widget SHALL offer Start while no timer runs, Pause while it runs and Resume while it is paused, and Stop while it runs or is paused. Its clock SHALL show the time run so far as h:mm:ss and SHALL not count the time it was paused. Every button SHALL be at least 48 x 48 px. (REQ-TCW-001)

#### Scenario: A paused timer does not count

- **GIVEN** a timer started at 09:00 and paused at 09:20
- **WHEN** the user resumes it at 09:30 and looks at 09:40
- **THEN** the clock SHALL read 0:30:00

@e2e exclude Asserted at the component edge in tests/components/CnTimeCapture.spec.js; the consuming app's mobile timer page drives it in a browser (pipelinq time-entry-mobile-offline 3.1).

### Requirement: Stop books the time once, also without a connection

Stop SHALL book the time run, in whole minutes (at least 1, at most 1440), on the object named by `register`, `schema` and `objectId` with one `POST {apiBase}/objects/{register}/{schema}/{objectId}/time-tracker/time` of `{start, durationMinutes}` (plus `note` and `project` when given), sent through `useOfflineQueue` so the write is kept with an idempotency key until a connection takes it. Stop SHALL wait until an object is named. While writes wait the widget SHALL say how many. (REQ-TCW-002)

#### Scenario: Time booked offline

- **GIVEN** no connection and a timer that ran 25 minutes on client Bakker
- **WHEN** the user presses Stop
- **THEN** one capture of 25 minutes SHALL be kept for client Bakker
- **AND** the widget SHALL say "1 entry waiting to be sent"
- **AND** the clock SHALL be back at 0:00:00

@e2e exclude Same component test; the offline replay itself is useOfflineQueue's (tests/composables/useOfflineQueue.spec.js).

### Requirement: A running timer survives a reload

A running or paused timer SHALL be kept in the browser's localStorage under the queue's name and picked up when the widget mounts again, with the time it already ran. Without storage the timer SHALL still run. (REQ-TCW-003)

#### Scenario: The phone reloads the page

- **GIVEN** a timer running since 09:00
- **WHEN** the page is reloaded at 09:10
- **THEN** the widget SHALL show the timer running with 0:10:00 on the clock

@e2e exclude Same component test.
