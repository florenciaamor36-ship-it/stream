# Stream Flow shared agent API — isolated implementation status

This branch starts from the production web backend's source tree but is **not deployed** and does not alter production data.

## Verified before this branch

- The web/PWA backend has an agent API, hashed/revocable agent keys, request audit records, CRUD for providers/accounts/customers/sales/templates/custom services, and expiration tied to the subscription entitlement.
- The Android repo's launcher activity is `WebContainerActivity`, not the native Compose `MainActivity`. Its build workflow supplies `WEB_APP_URL=https://florenciaamor36-ship-it.github.io/stream/`; that live page's bundle was checked and points to the same production Worker API, `https://stream-flow-api.tiendasshoficial.workers.dev`. The Android WebView and web app therefore use the same backend/session when built with that workflow configuration; a second Firebase sync layer is not required for that launcher path.
- The native Room/Firebase code is a separate, non-launcher code path; its Firestore sync gate is hard-coded off. It should not be described as the blocker for the WebView route.
- The web app's sign-in code is email/password, not Google. That remains a real discrepancy with the owner's description, and the actual installed APK/configuration has not been verified. No production Auth configuration, Firestore rules, or user documents are changed here.

## Changes in this branch

- Allow the admin to issue an agent key bound to the admin's own account, while still refusing keys targeting a different admin account. This enables the account owner to delegate their own account to an agent without sharing a Google/Firebase password.
- Add agent endpoints for own settings, upcoming-expiration summary, agent-key listing/creation/revocation within the authorized account, and admin-only subscription-token inventory, generation, and audit logs. Customer-bound keys remain forbidden from token-administration endpoints.
- Include subscription expiration in agent context. Agent keys remain checked against the same subscription expiration and revocation state on every request.
- Add a distinct `internet` custom-service category in the web UI. For the built-in `Internet` service, the account credential field is labelled as a username, and a new Internet account defaults to a single full-account record rather than profile slots.
- Add synthetic Worker smoke coverage for account-bound admin-agent access, token endpoints, settings, expiration summary, and Internet service creation.

## Not complete / hard gate before production

- No deployment has occurred. The branch adds API and service-catalog behavior, but production web and the current Android WebView are still served by the unmodified production site/backend. A reviewed preview/deployment and tests are still needed to make these branch changes available to users.
- Verify the installed APK's `WEB_APP_URL` before asserting its runtime behavior; only the repository workflow configuration and the two public web bundles were verified here. The web login shown by source is email/password, not Google, so the owner's Google sign-in description still needs reconciliation before account identity behavior is declared correct.
- This phase models Internet using Stream Flow's service catalog and account/sale fields; a dedicated Internet customer/credential model with the exact required SSH fields and full UI/data-contract tests is still needed before calling that service complete.
- Existing CI confirms build + synthetic Worker tests, not a real-account round trip or phone test. Those are required before release.
