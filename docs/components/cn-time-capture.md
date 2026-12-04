# CnTimeCapture

A Start / Pause / Stop timer that books the time on an OpenRegister object through the time-tracker leaf, also without a connection.

```vue
<CnTimeCapture
	register="pipelinq"
	schema="client"
	:object-id="client.id"
	queue="pipelinq-time"
	@captured="onCaptured" />
```

Stop sends `{ start, durationMinutes, note?, project? }` to `POST {apiBase}/objects/{register}/{schema}/{objectId}/time-tracker/time` (OpenRegister writes one NC TimeManager time entry and links it to the object) through [`useOfflineQueue`](../utilities/composables/use-offline-queue.md): the capture is kept in IndexedDB under an idempotency key and sent once there is a connection, so a resend never books the same time twice. The time is booked in whole minutes, at least 1 and at most 1440. While captures wait, the widget says "1 entry waiting to be sent" or "\{count\} entries waiting to be sent".

Stop waits until `register`, `schema` and `objectId` name an object, so a page can let the user start the timer and pick the client or lead afterwards.

A running or paused timer is kept in localStorage under `cn-time-capture:<queue>` and picked up after a reload. Without storage it still runs; it is only forgotten on a reload.

The buttons are at least 48 x 48 px, for a phone.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `register` | `String` | `''` | Register id or slug of the object the time is booked on. |
| `schema` | `String` | `''` | Schema id or slug of the object. |
| `objectId` | `String` | `''` | Uuid of the object (a client, a lead, a case). Stop waits until there is one. |
| `apiBase` | `String` | `'/apps/openregister/api'` | Base API URL for OpenRegister. |
| `queue` | `String` | `'time-tracker'` | Name of the offline queue and of the kept timer state. |
| `note` | `String` | `''` | Note sent with the capture. |
| `project` | `String` | `''` | TimeManager project a new task is made under when the object has no task yet; empty leaves OpenRegister's default. |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `captured` | `{ key, start, durationMinutes, objectId }` | The capture is kept (and sent when online). |
| `state` | `'idle' \| 'running' \| 'paused'` | The timer's state changed. |
