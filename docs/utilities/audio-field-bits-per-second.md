# AUDIO_FIELD_BITS_PER_SECOND

The bit rate a form's `type: "audio"` field records at: `32000` (32 kbit/s). Clear enough for speech, and small enough that the longest clip a field allows (120 seconds) fits the 1 MB cap of a file carried inline in a payload.

```js
import { AUDIO_FIELD_BITS_PER_SECOND, audioClipBytes } from '@conduction/nextcloud-vue'

new MediaRecorder(stream, { audioBitsPerSecond: AUDIO_FIELD_BITS_PER_SECOND })
```

`CnAudioCapture` passes it to the browser's `MediaRecorder`. See [audioClipBytes](./audio-clip-bytes.md) for the size of a clip.
