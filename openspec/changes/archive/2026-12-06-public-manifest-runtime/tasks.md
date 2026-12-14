# Tasks: public-manifest-runtime

> Boot/transport only (ADR-032 `kind: code`). No component changes.
> Checkbox budget: 3 tasks × 2 = 6 unindented `- [ ]` lines (cap 20).

## Implementation Tasks

### Task 1: Host mode in mountCnApp
- **spec_ref**: `openspec/changes/public-manifest-runtime/specs/public-manifest-runtime/spec.md#requirement-mountcnapp-must-accept-a-host-mode-and-default-to-nextcloud`
- **files**: `src/utils/mountCnApp.js`, `tests/utils/mountCnApp.host.spec.js`, `docs/utilities/mount-cn-app.md`
- **acceptance_criteria**:
  - `host` defaults to `'nextcloud'`; an app calling without it boots byte-identically to before — asserted against a recorded pre-change boot, not by inspection
  - `'public'` mounts the caller-supplied element and never looks for `#app-content`
  - An unrecognised value throws naming the accepted set; it does NOT fall back to either mode
- [x] Implement — the library's boot is `mountCnApp()` (`openspec/specs/mount-cn-app`); the first draft named it `bootstrapCnApp()`, which never existed, so the spec now names `mountCnApp`. `host`, `baseUrl`, `credential`, `routerBase`: a public boot mounts the given element, takes `routerBase` and calls `configureCnFetch({ host: 'public', ... })`; `assertCnHost()` refuses an unknown host by name, a public boot without an element, and a Nextcloud boot on a page without `OC` (the positive control task 3 relies on).
- [x] Test — `tests/utils/mountCnApp.host.spec.js`: the no-host boot equals the boot recorded on development d1dc0577 (router base, routes, mounted markup, first request URL and `requesttoken`), checked by running the same test against the pre-change file; public boot (own element, no `#app-content` lookup, router base, no `generateUrl`, bearer and no `requesttoken`, credential not in the URL); unknown host, missing element and missing `OC` refused.

### Task 2: Public transport in cnFetch
- **spec_ref**: `openspec/changes/public-manifest-runtime/specs/public-manifest-runtime/spec.md#requirement-public-transport-must-use-a-bearer-credential-and-must-not-leak-it`
- **files**: `src/utils/cnFetch.js`, `src/utils/__tests__/cnFetch.public.spec.js`
- **acceptance_criteria**:
  - Public mode sends the bearer credential and NO `requesttoken`; nextcloud mode is unchanged
  - URLs resolve from the configured base; `generateUrl` is not called in public mode
  - The credential appears in no URL, log line or error payload — asserted on a deliberately failing request, since that is the path that serialises context
- [x] Implement
- [x] Test

### Task 3: Globals-free integration test with a positive control
- **spec_ref**: `openspec/changes/public-manifest-runtime/specs/public-manifest-runtime/spec.md#requirement-a-manifest-must-render-with-no-nextcloud-globals-present`
- **files**: `tests/integration/publicHostBoot.spec.js`, `src/components/**` (fixes only where a component reaches for a global)
- **acceptance_criteria**:
  - The environment DELETES `OC`, `OCA`, `OCP` and the `requesttoken` element before booting
  - The control runs FIRST: the same manifest booted with `host: 'nextcloud'` in that environment must FAIL, and that failure is asserted — otherwise a green public-mode test proves only that the environment supplied the globals anyway
  - A component reaching for a Nextcloud global fails the test by name; the fix goes into the component, and a `host` prop is not added
  - The test covers at least one page of each type the portal will serve, so the pass is not a single-page result generalised
- [x] Implement — page types per the coordinator decision of 6 Dec 2026 09:53Z (index and detail, read-only). The globals-free render found three readers, fixed at their dependency, not with a host prop: `useObjectStore` (and every caller of `prefixUrl`/`buildHeaders`) now follows the transport, because the transport state moved to `src/utils/cnTransport.js` and `headers.js` reads it (public: `baseUrl` prefix, bearer, no `requesttoken`/OCS header, `generateUrl` not called); `sharedRegistryIfInstalled()` does not read `window.OCA` on a public host (no OpenRegister bootstrap to share with); `CnRelatedObjectsWidget`'s relations, schema-title and file/contact link URLs go through `prefixAppPath` instead of `generateUrl`. No component reads the host.
- [x] Test — `tests/integration/publicHostBoot.spec.js`: deletes `OC`/`OCA`/`OCP` and the requesttoken element and traps every read; the control runs first (the same manifest booted as a Nextcloud app throws); the public boot renders the index page and the detail page with the case's title, every request goes to the base with the bearer and no `requesttoken`, and no global is read; a fixture page reading `OC` is reported as `CnGlobalReader reads OC`. Against the pre-fix `headers.js`, `registry.js` and widget it fails naming CnPageRenderer, CnDetailPage, CnDetailWidgetHost and CnRelatedObjectsWidget.
