## ADDED Requirements

### Requirement: A run keeps its answers on the device while there is no connection

A checklist run whose content sets `keepOffline` SHALL keep the answers a save could not send for want of a connection
on the device, SHALL say so, and SHALL let the user move on. When the connection returns it SHALL save every kept answer
and then finish a run that was asked to finish meanwhile. A reload SHALL restore the kept answers. Without
`keepOffline` a failed save SHALL stay an error and the page SHALL stay.

#### Scenario: No signal on site
- **GIVEN** a run with `keepOffline` and a device without a connection
- **WHEN** the inspector answers a question and moves on
- **THEN** the run SHALL show "Kept on this device. Sent when the connection returns." and the next question
- **AND** no error SHALL be shown

#### Scenario: The connection returns
- **GIVEN** answers kept on the device
- **WHEN** the browser is online again
- **THEN** every kept answer SHALL be saved, and the kept line SHALL go

#### Scenario: Finished without a connection
- **GIVEN** a run the inspector finished while offline
- **WHEN** the connection returns
- **THEN** the kept answers SHALL be saved first and the run SHALL finish after

#### Scenario: A reload in between
- **GIVEN** answers kept on the device and the page reloaded
- **WHEN** the run opens with a connection
- **THEN** the kept answers and their held photos SHALL be restored and saved
