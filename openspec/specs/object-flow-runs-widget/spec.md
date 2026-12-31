# object-flow-runs-widget Specification

## Purpose

An object's detail page lists the flow runs that changed the object, read from the flow attribution on the object's own audit rows (`flowRun`, `flowNode`, `flowStep`), so an administrator can go from a wrong object to the run that wrote it.

## Requirements

### Requirement: A detail page lists the flow runs that changed its object

An `object-flow-runs` widget SHALL read the object's audit rows and list each run they name once, newest first, with the flow's name, the run's status, the nodes it changed the object in (in step order) and when it last did, linking to the run's page `/apps/openregister/flow-runs/{uuid}`. A run whose record no longer answers (removed by retention) SHALL stay listed with its nodes and time, marked as no longer kept and without a link. When no audit row names a run, the widget SHALL render nothing, heading included.

#### Scenario: Runs on the object page

- **GIVEN** an object whose audit rows carry `flowRun`, `flowNode` and `flowStep`
- **WHEN** its detail page renders the widget
- **THEN** it lists those runs newest first, each with the flow's name, the step, the time and the run's status, linking to the run page
- @e2e exclude covered by the CnObjectFlowRunsWidget unit tests; the consuming app's detail page exercises it end to end

#### Scenario: A pruned run

- **GIVEN** an audit row whose run was removed by retention
- **WHEN** the list renders
- **THEN** the row still shows the flow node and time, marked as no longer kept, without a link
- @e2e exclude covered by the CnObjectFlowRunsWidget unit tests; retention cannot be staged in an e2e run

#### Scenario: No runs

- **GIVEN** an object no flow touched
- **WHEN** the page loads
- **THEN** the widget renders nothing
- @e2e exclude covered by the CnObjectFlowRunsWidget unit tests
