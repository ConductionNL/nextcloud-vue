# openRegisterVersionedPrefix

`openRegisterVersionedPrefix()` returns the prefix of OpenRegister's versioned
API paths (`'/api/v1'`) when the instance's OpenRegister publishes it in its
platform capability (`openregister.platform.apiPath`, REQ-OAS-PATH-002), and
`null` for an OpenRegister from before the `/api/v1` aliases. It is read once
per page; a page whose capabilities cannot be read is asked again on the next
call.

```js
import { openRegisterVersionedPrefix } from '@conduction/nextcloud-vue'

openRegisterVersionedPrefix() // '/api/v1', or null against an older OpenRegister
```

[`openRegisterApiPath`](./open-register-api-path.md) uses it to map a
deprecated path to its successor.

Source: `src/utils/openRegisterApiPath.js`.
