## ADDED Requirements

### Requirement: A people list can put a person's fields on one line
A people placement in the list layout with `content.fieldsOnOneLine: true` MUST show the person's role, organisation
and start label, each only when it would show on its own line, as one line joined by " · ". Without the option, or in
another layout, each field MUST keep its own line.

#### Scenario: A new colleague with role and team
- GIVEN a list placement with `fieldsOnOneLine: true` and `showFields: {role: true, organisation: true}`
- AND Yasmina's role is "Permits adviser" and her organisation "Permits team"
- WHEN the widget renders
- THEN her row shows one line "Permits adviser · Permits team" under her name

#### Scenario: The default keeps one line per field
- GIVEN a list placement without `fieldsOnOneLine`
- WHEN the widget renders
- THEN the role and the organisation each show on their own line
