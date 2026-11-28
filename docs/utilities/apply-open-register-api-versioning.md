# applyOpenRegisterApiVersioning

`applyOpenRegisterApiVersioning(client?)` adds a request interceptor to an
axios client (the app's `@nextcloud/axios` by default) that maps every request
URL through [`openRegisterApiPath`](./open-register-api-path.md): calls to a
deprecated unversioned OpenRegister path go to its `/api/v1/` successor when
the instance's OpenRegister serves one, and stay as they are against an older
OpenRegister. Installed once per client; returns whether the client maps its
requests.

`registerTranslations()` calls it, so every app that boots the library gets
it for its own OpenRegister calls too, with no code change:

```js
import { registerTranslations } from '@conduction/nextcloud-vue'

registerTranslations() // also: axios OpenRegister calls go to /api/v1 when served
```

Source: `src/utils/axiosDefaults.js`.
