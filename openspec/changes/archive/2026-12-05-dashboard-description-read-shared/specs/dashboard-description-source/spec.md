## ADDED Requirements

### Requirement: A component on the page reuses the description's read

A dashboard with `descriptionSource` MUST read that url once per load and MUST give a component on the page that asks for the same url (an app path, with or without `/index.php`) that same read, so the endpoint is requested once. For another url, or on a page without `descriptionSource`, it MUST answer null so the component reads on its own. A description refresh MUST read the source again.

#### Scenario: The availability toggle shares the header's read
- GIVEN the contact-centre dashboard with `descriptionSource` `/apps/pipelinq/api/kcc-werkplek/state` and a header component that needs the agent's availability from the same endpoint
- WHEN the page opens
- THEN the endpoint is requested once, the description shows its `availabilityLine` and the component reads `agentProfile` from the same answer

#### Scenario: Another url reads on its own
- GIVEN a dashboard whose `descriptionSource` is `/apps/pipelinq/api/worklist/summary`
- WHEN a component asks for `/apps/pipelinq/api/kcc-werkplek/state`
- THEN it gets null and reads that endpoint itself
