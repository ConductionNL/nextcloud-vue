# Delta: detail-page-record-read

## MODIFIED Requirements

### Requirement: A user name lookup that is running is shared

When `resolveNextcloudUser` is called for a uid while a lookup of that uid is still running, the library SHALL share that lookup and SHALL NOT send a second autocomplete request. Once the lookup settles the running lookup SHALL be forgotten; a later call SHALL be answered from the tab's remembered names when the lookup found the user (data-display: a resolved display name is remembered in the tab for five minutes), and SHALL send a new request otherwise.

#### Scenario: A header and a data card name the same person
- **GIVEN** a record page that shows `hanna.bos` in its header meta line and in a data card
- **WHEN** both resolve the name at the same moment
- **THEN** one `core/autocomplete/get?search=hanna.bos` request is sent
