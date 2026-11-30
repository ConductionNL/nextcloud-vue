# Delta: data-display

## ADDED Requirements

### Requirement: A resolved display name is remembered in the tab for five minutes

The library SHALL remember a user or group display name that a core autocomplete (or provisioning) lookup found, in the tab's session storage under the signed-in user's id, for five minutes. Within that time a user or group name lookup (`resolveNextcloudUser`, `primeNextcloudUser`, `userDisplayName`, `primeUserDisplayName`, `groupDisplayName`, `loadGroupDisplayName`, `primeGroupDisplayName`) SHALL answer the remembered name and SHALL NOT send a request. A name that only fell back to the id SHALL NOT be remembered. Without a signed-in user or a usable session storage nothing SHALL be remembered and lookups SHALL behave as before.

#### Scenario: A reload names the assignee without asking
- **GIVEN** a list page that showed `hanna.bos` as "Hanna Bos" after a core autocomplete lookup
- **WHEN** the page is reloaded in the same tab within five minutes
- **THEN** the assignee cell shows "Hanna Bos" and no `core/autocomplete/get?search=hanna.bos` request is sent

#### Scenario: A team name is remembered the same way
- **GIVEN** a Team column that showed group `vergunningen` as "Team Vergunningen"
- **WHEN** the page is reloaded within five minutes
- **THEN** the cell shows "Team Vergunningen" and no group lookup is sent

#### Scenario: An unknown id is asked for again
- **GIVEN** a lookup of `ghost` that found no user and showed the id
- **WHEN** the page is reloaded
- **THEN** `ghost` is looked up again

#### Scenario: The memory expires
- **GIVEN** a name remembered more than five minutes ago
- **WHEN** it is shown again
- **THEN** it is looked up again

#### Scenario: Names stay with the user who looked them up
- **GIVEN** names remembered while `admin` was signed in
- **WHEN** another user signs in in the same tab
- **THEN** none of `admin`'s remembered names are used
