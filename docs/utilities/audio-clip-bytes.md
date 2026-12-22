# audioClipBytes

The size in bytes of an audio clip of a given length, at the rate an audio form field records at (`AUDIO_FIELD_BITS_PER_SECOND`, 32 kbit/s).

```js
import { audioClipBytes, AUDIO_FIELD_BITS_PER_SECOND } from '@conduction/nextcloud-vue'

audioClipBytes(120) // 480000
audioClipBytes(30, 64000) // 240000
```

| Parameter | Type | Description |
| --- | --- | --- |
| `seconds` | `number` | Length of the clip. Zero, negative or not a number gives 0. |
| `bitsPerSecond` | `number` | Optional rate. Defaults to `AUDIO_FIELD_BITS_PER_SECOND`. |

Returns the bytes of audio before any `data:` URL encoding. A 120-second clip, the longest an audio field allows, stays under the 1 MB cap for a file carried inline in a payload also after base64 encoding.

Used by `CnAudioCapture`, which records a form's `type: "audio"` field at this rate.
