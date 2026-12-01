## ADDED Requirements

### Requirement: an extended relation shows its name

When a relation field's value is the referenced object inline (the page read
its object with `_extend[]=<field>`), CnObjectDataWidget MUST show that
object's display name, keyed by its `@self.id` or `id`, without reading it
again, and MUST NOT render the object itself.

#### Scenario: PqContactpersoon client field
- GIVEN a contact read with `_extend[]=client`, its `client` the client object
- WHEN the contact details render
- THEN the Client field reads the client's name, e.g. "Sportclub Zuiddrecht 1958"
