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
- Add a dedicated Internet account form: customer name, WhatsApp, username/password, editable subscription days (presets include 7, 15, 30, 60, 90), due date, app, server type, prepaid/abono, company, notes, and payment state (paid/owes/partial/unpaid). Internet records no longer show irrelevant provider/cost/profile controls. A distinct `internet` service category is also available.
- Add synthetic Worker smoke coverage for account-bound admin-agent access, token endpoints, settings, expiration summary, Internet catalog creation, and a full Internet account CRUD/data round trip with synthetic credentials.

## Not complete / hard gate before production

- No deployment has occurred. The branch adds API and service-catalog behavior, but production web and the current Android WebView are still served by the unmodified production site/backend. A reviewed preview/deployment and tests are still needed to make these branch changes available to users.
- Verify the installed APK's `WEB_APP_URL` before asserting its runtime behavior; only the repository workflow configuration and the two public web bundles were verified here. The web login shown by source is email/password, not Google, so the owner's Google sign-in description still needs reconciliation before account identity behavior is declared correct.
- The dedicated Internet fields are implemented for the isolated web/API preview only; they have not been deployed or verified against real accounts or through a live phone session.
- Existing CI confirms build + synthetic Worker tests, not a real-account round trip or phone test. Those are required before release.
