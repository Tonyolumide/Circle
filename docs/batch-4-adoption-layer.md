# Batch 4: adoption and trust-status layer

Batch 4 creates a low-friction path from an existing community savings group to a future protected payment product. It does not add production authentication, banking, custody, messaging, or blockchain execution.

## Product modes

### Tracker circle

The group continues moving money through cash, bank transfer, or mobile money outside The Circle. The product provides invitations, agreed rules, contribution records, payout order, and reminders.

Tracker status meanings are deliberately limited:

- `awaiting`: no payment has been reported;
- `reported`: the member says they paid;
- `confirmed`: the organizer checked an off-platform receipt;
- `late`: the agreed due date passed without confirmation.

Neither `reported` nor `confirmed` means that The Circle or a bank verified settlement. Tracker mode does not guarantee or insure payments.

### Protected circle

The contribution route goes through the provider-neutral payment boundary. Only the idempotent settlement path can create `verified` status. The route handler checks membership, circle mode, currency, and the exact agreed amount before issuing quotes, sessions, or settlement records.

Security deposits, account funding, provider settlement, and GIWA transactions remain simulated.

## Authorization model

The sandbox account is selected by an HTTP-only cookie. This is demonstration state, not production authentication.

Route handlers independently enforce:

- members can report only their own tracker payment;
- organizers can confirm only a previously reported tracker payment;
- only organizers can queue group reminders;
- only members can read a circle API;
- tracker circles cannot use protected payment or settlement endpoints;
- protected payments must match the circle's agreed amount and currency; and
- invitation joining records the authenticated sandbox account against one membership.

Client-side button visibility is not treated as authorization.

## Invitation safety

Each circle receives a random invitation code and a scannable QR representation of the same URL. The join page displays the protection mode, amount, frequency, current round, organizer, and complete payout order before acceptance.

A production invitation system also needs expiry, revocation, one-time or domain restrictions, rate limiting, abuse controls, and durable consent records.

## In-memory limitations

All Batch 4 state is stored in a process-global in-memory map. It resets when the server restarts and does not work as shared production state across serverless instances.

Production replacements include:

1. a relational database with transactions and immutable audit records;
2. Clerk, Descope, Auth0, or another reviewed identity provider;
3. database-level membership and organizer authorization;
4. a queue and delivery provider for email, SMS, WhatsApp, and push reminders;
5. regulated payment and conversion partners by launch country;
6. webhook signature verification plus persistent idempotency keys;
7. audited smart-account, sponsor, and circle contracts; and
8. compliance, safeguarding, dispute, privacy, and consumer-duty review.

## Suggested next validation

Test the Tracker flow with five to ten real organizers using demonstration data only. Measure circle-import completion, invitation acceptance, reminder usefulness, confirmation disputes, and willingness to upgrade before integrating live money.
