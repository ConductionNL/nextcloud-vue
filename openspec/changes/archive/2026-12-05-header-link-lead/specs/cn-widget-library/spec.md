## ADDED Requirements

### Requirement: A widget header link can carry lead text
CnWidgetWrapper MUST draw `headerLink.lead`, when it is a non-blank text, as plain text right before a header link in
the header's actions group, and MUST draw nothing extra without it.

#### Scenario: Team strip with its lead
- GIVEN a widget with headerLink `{ label: "weekstart om 09:30 in kamer 3.08", href, lead: "Ruud Hofstede is teamleider · " }`
- WHEN its header renders
- THEN "Ruud Hofstede is teamleider ·" is drawn as text right before the link

#### Scenario: No lead
- GIVEN a widget with a header link and no lead
- THEN the header shows only the link, as before
