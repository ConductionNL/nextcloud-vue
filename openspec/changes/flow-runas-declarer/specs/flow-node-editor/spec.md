## ADDED Requirements

### Requirement: The step editor shows who declared a trigger's runAs
The step editor SHALL show, under the `runAs` picker, the user the trigger runs as and the user who declared it, read from the server-written `runAsDeclaredBy`. It SHALL NOT offer `runAsDeclaredBy` as an editable field.

#### Scenario: The editor shows the declarer
- GIVEN a flow whose schedule trigger runs as admin, declared by temp
- WHEN the trigger is opened in the step editor
- THEN it reads "Runs as admin, declared by temp"

#### Scenario: The declarer is not a field
- GIVEN the same trigger
- WHEN the step editor lists its fields
- THEN `runAsDeclaredBy` is not among them
