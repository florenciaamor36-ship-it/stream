# Stream Flow shared agent API — isolated implementation status

This branch starts from the production web backend's source tree but is **not deployed** and does not alter production data.

## Verified before this branch

- The web/PWA backend has an agent API, hashed/revocable agent keys, request audit records, CRUD for providers/accounts/customers/sales/templates/custom services, and expiration tied to the subscription entitlement.
- The Android project is separate. Its audited Firestore synchronization gate is hard-coded off, so Android does not currently share the web worker's data store.
- The Android source reviewed uses Firebase email/password sign-in; this must be reconciled with the owner's description of Google sign-in before connecting identity. No production Auth configuration, Firestore rules, or user documents are changed here.

## Changes in this branch

- Allow the admin to issue an agent key bound to the admin's own account, while still refusing keys targeting a different admin account. This enables the account owner to delegate their own account to an agent without sharing a Google/Firebase password.
- Add agent endpoints for own settings, upcoming-expiration summary, agent-key listing/creation/revocation within the authorized account, and admin-only subscription-token inventory, generation, and audit logs. Customer-bound keys remain forbidden from token-administration endpoints.
- Include subscription expiration in agent context. Agent keys remain checked against the same subscription expiration and revocation state on every request.
- Add a distinct `internet` custom-service category in the web UI. For the built-in `Internet` service, the account credential field is labelled as a username, and a new Internet account defaults to a single full-account record rather than profile slots.
- Add synthetic Worker smoke coverage for account-bound admin-agent access, token endpoints, settings, expiration summary, and Internet service creation.

## Not complete / hard gate before production

- No deployment has occurred. The Android client has not yet been ported to the Worker API or proven against the same account identity/store.
- The repositories do not currently prove that the account identity in Android, web, and agent API is one canonical Google UID. Do not enable shared production sync until the identity contract, token validation, ownership mapping, and rollback plan are verified against synthetic users.
- This phase models Internet using Stream Flow's service catalog and account/sale fields; a fully dedicated Internet subscription form with all required SSH customer attributes still needs UI/data-contract tests before it can be called complete.
- Builds/device tests and cross-client round-trip tests are required before release. Existing CI/synthetic tests are not a real-account or phone test.
