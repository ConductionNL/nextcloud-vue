# openRegisterApiPath

`openRegisterApiPath(url)` returns the URL an OpenRegister API request should
go to. OpenRegister serves every API route under `/api/v1/` and keeps the
unversioned `/api/...` paths as deprecated aliases (REQ-OAS-PATH-001), which
it will retire. When the instance's OpenRegister publishes its versioned
prefix in the platform capability (`openregister.platform.apiPath`,
REQ-OAS-PATH-002), a deprecated path comes back as its `/api/v1/` successor,
by the same rule as OpenRegister's `ApiPathAliases::successorOf`:

```js
import { openRegisterApiPath } from '@conduction/nextcloud-vue'

openRegisterApiPath('/index.php/apps/openregister/api/objects/r/s?_limit=5')
// '/index.php/apps/openregister/api/v1/objects/r/s?_limit=5'
openRegisterApiPath('/apps/openregister/api/objects/r/s/1/filesMultipart')
// '/apps/openregister/api/v1/objects/r/s/1/files-multipart'
openRegisterApiPath('/apps/openregister/api/graphql')   // unchanged: no alias
openRegisterApiPath('/apps/pipelinq/api/leads')         // unchanged: not OpenRegister
```

Unchanged: other apps' URLs, paths OpenRegister serves without an alias
(GraphQL, MCP, WFS, calendar feeds, metrics, health, federation), already
versioned paths, and every path on an OpenRegister that publishes no prefix
(releases from before the `/api/v1` aliases), so a library raise never breaks
an app against an older OpenRegister.

You rarely call it yourself: [`prefixUrl`](./cn-fetch.md) applies it, and
[`registerTranslations()`](../getting-started.md#register-library-translations-required) installs
[`applyOpenRegisterApiVersioning`](./apply-open-register-api-versioning.md) on
the app's `@nextcloud/axios`, so axios calls and `fetch(prefixUrl(...))` calls
move together. Wrap it around a raw `fetch(generateUrl(...))` to an
OpenRegister path.

`openRegisterVersionedPrefix()` returns the published prefix (`'/api/v1'`) or
`null`; it is read once per page.

Source: `src/utils/openRegisterApiPath.js`.
