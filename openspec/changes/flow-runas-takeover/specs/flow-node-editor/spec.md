## ADDED Requirements

### Requirement: A runAs declaration can be taken over from the editor and the flow list
The step editor SHALL offer "Take over declaration" when a trigger's `runAs` was declared by another user, and the flow list SHALL offer it as a bulk action on the selected flows. Both SHALL call OpenRegister's `POST /api/flows/redeclare` and show the server's answer: the new declarer, no declarer when the caller is the runAs account, or the reason it was refused.

#### Scenario: Take over from the editor
- GIVEN a flow whose schedule trigger runs as admin, declared by temp
- AND the signed-in user is admin or holds a live grant to act as admin
- WHEN they choose "Take over declaration" in the step editor
- THEN the declaration moves to them, or is dropped when they are admin
- AND the editor shows the new state

#### Scenario: A refused take-over keeps the old declarer
- GIVEN the same flow and a user without a grant to act as admin
- WHEN they choose "Take over declaration" in the step editor
- THEN the editor still reads "declared by temp" and shows the reason the server gave

#### Scenario: Take over in bulk from the list
- GIVEN several flows selected in the flow list
- WHEN the user chooses "Take over declaration"
- THEN a dialog lists each flow as taken over, or refused with the reason
