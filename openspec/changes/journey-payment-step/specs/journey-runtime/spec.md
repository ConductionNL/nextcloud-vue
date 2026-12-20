# journey-runtime

## ADDED Requirements

### Requirement: A payment step MUST be anchored to an earlier write and carry no amount

A journey MAY declare a step of type `payment` with `provider` (an app id), `subject` (the `as` of a write declared by an earlier step; a write without `as` is named `write<index>`) and `gate` (`required` or `optional`, default `required`). The renderer SHALL report as a shape error, and SHALL NOT render the journey, a payment step whose `subject` names no earlier write, that has no `provider`, that carries `amount`, `currency`, `fee` or `price`, or whose `gate` is another value. (REQ-JPS-001)

#### Scenario: Payment before the write it charges

- **GIVEN** a journey whose payment step on `application` comes before the step that writes `application`
- **WHEN** CnJourney renders it
- **THEN** it SHALL show the shape error for that step and no form

@e2e exclude Asserted at the component edge in tests/components/CnJourneyPayment.spec.js; no host mounts a journey with a payment step yet.

### Requirement: The provider renders the payment step

A provider app SHALL register the renderer of its payment steps with `registerJourneyPaymentRenderer(provider, component)`. CnJourney SHALL mount that renderer for a payment step whose `provider` matches, with `step`, `subject` (the written object), `runId` and `previous` (the step's recorded `{ outcome, requestId }`), and SHALL say so instead when no renderer is registered. Registered renderers SHALL be shared by every bundle on the page, and a renderer MAY be a `{ mount(el, props), unmount(el) }` pair, which CnJourney SHALL host in an element it owns with `props` = `{ step, subject, runId, previous, onOutcome }`, treating `onOutcome(report)` as the component's `outcome` event. (REQ-JPS-002)

#### Scenario: A renderer from another app's bundle

- **GIVEN** shillinq's every-page script registers a mount pair for provider `shillinq`
- **AND** portaliq's bundle mounts a journey with a payment step for `shillinq`
- **WHEN** the filer reaches the step on a written subject
- **THEN** CnJourney SHALL call the pair's `mount` with an element it owns and the subject
- **AND** the outcome passed to `onOutcome` SHALL be recorded and gated as an emitted `outcome`

@e2e exclude Same component test.

#### Scenario: No app for the provider

- **GIVEN** a payment step for provider `shillinq` and no renderer registered for it
- **WHEN** the filer reaches the step
- **THEN** the step SHALL say no app for shillinq is available

@e2e exclude Same component test.

### Requirement: Nothing is charged before the subject is written

CnJourney SHALL mount the payment renderer only when the run store holds the object the step's `subject` names, as reported by the run API when the earlier step committed (`committed.objects`, by `as`). Until then the step SHALL say it waits until the application is saved. (REQ-JPS-003)

#### Scenario: Subject not written

- **GIVEN** the run API did not report the `application` write as committed
- **WHEN** the filer reaches the payment step on `application`
- **THEN** no payment renderer SHALL be mounted

@e2e exclude Same component test.

### Requirement: The gate decides whether the run moves on, and a resumed run reuses its request

CnJourney SHALL save the outcome the renderer reports, with its request id, to the run under the step's id. Under a `required` gate it SHALL move on only on `noFee`, `complete` or `unpriced` and SHALL hold the run on the step otherwise; under an `optional` gate it SHALL move on whatever the outcome. A resumed run SHALL hand the renderer the recorded request so no second one is raised. (REQ-JPS-004)

#### Scenario: Required fee not yet authorized

- **GIVEN** a required payment step whose renderer reports `blocked` with request `req-1`
- **WHEN** the outcome arrives
- **THEN** the run SHALL stay on the payment step with `{ outcome: blocked, requestId: req-1 }` saved
- **AND** when the renderer then reports `complete` the run SHALL move to the next step

@e2e exclude Same component test; the live run is shillinq leges-at-intake 2.2.
