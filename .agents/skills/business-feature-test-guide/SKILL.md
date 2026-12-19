---
name: business-feature-test-guide
description: Update docs/test-guide.md whenever a Smart Expense business feature, workflow, API, validation rule, permission rule, or analytics event is added or changed. Use during implementation and review of business feature changes.
---

# Keep the manual test guide in sync

Whenever implementing or changing a Smart Expense business feature, update `docs/test-guide.md` in the same change. This applies to UI flows, API contracts, business rules, database effects, authorization, error handling, and PostHog events. Do not wait for the user to request test documentation.

## Workflow

1. Read `docs/spec.md`, the relevant implementation, and `docs/test-guide.md`.
2. Identify observable user actions and testable outcomes. Include successful paths, important boundaries, validation/errors, persistence, permissions, and analytics when affected.
3. Add or revise checklist rows with a stable unique ID, screen or API, concrete numbered actions, expected result, and an unrun status. Follow the existing style and tables in `docs/test-guide.md`.
4. For PostHog changes, document how to trigger the event and how to verify its name, `parse_id`/identity linkage, required properties, absence conditions, and privacy exclusions. Do not include raw transaction data in analytics examples.
5. Link related test cases into the smoke test when they are part of a primary workflow. Remove or mark obsolete cases when a feature is removed.
6. Keep test instructions accurate to the implementation. Clearly state when a case needs a test-only fault, is limited by a provider quota, or cannot be safely run against production.
7. If the feature changes an agreed contract or product rule, update `docs/spec.md` alongside the test guide. Do not silently broaden product scope.

## Test case format

Use the existing table format:

| ID | Screen | Test steps | Expected result | Result |
|---|---|---|---|---|
| FEATURE-01 | Screen/API | Concrete user action sequence | Observable result and relevant data/event | Not run |

Use concise stable prefixes for a feature (for example `BUD`, `TX`, `AI`, `AUTH`, `PH`). Avoid vague directions such as "test as usual". A tester should be able to follow the steps without inferring what to click or what proves success.

## Completion check

Before finishing a business feature task, verify that:

- The guide covers the changed user flow and its important failure/boundary case.
- Database persistence and user isolation are covered for data changes.
- Analytics tests specify both positive and negative conditions where relevant.
- Any instructions that would touch production or incur provider usage are clearly scoped to a test environment or marked as skipped when unavailable.
