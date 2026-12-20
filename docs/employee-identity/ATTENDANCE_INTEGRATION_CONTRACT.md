# Attendance integration contract proposal, version 2

The deployed v1 Attendance record and management endpoints remain email-based. EEP sends the reviewed company address, or the safe legacy company binding, using the existing read or management key. A reviewed personal address displays **Personal email support pending** and is never sent for v1 approval, activation or revocation. V1 cannot safely rename or transfer historical ownership. EEP blocks switching an existing reserved Attendance email to another address. Access status and OTP verification come from the upstream management response.

Future v2 bindings should use the immutable EEP `User._id` or a one-to-one opaque external identifier as `employeeRef`. Attendance owns `attendanceIdentityId` and attendance records. The binding stores `employeeRef`, `attendanceIdentityId`, normalized contact email, verified timestamp, lifecycle state and monotonic `accessVersion`. Unique indexes on each stable reference and active login identity arbitrate concurrency. Historical records retain their original `attendanceIdentityId` across email changes.

| Proposed operation | Required behavior |
| --- | --- |
| Read active binding and history | Authenticate backend key and scope; return stable IDs, binding state and record provenance; never infer identity from the browser email |
| Reserve / authorize | Explicit HR intent with `employeeRef`, normalized company or personal email, `expectedVersion`, `requestId` and reason; return pending verification until ownership confirmed |
| Change email | Retain the same Attendance identity and history; reserve the new address, require OTP proof and apply a reviewed CAS transition |
| Activate / deactivate / revoke | Version check, durable idempotency key, authenticated service and audit event; reject stale versions and preserve historical reads |
| Retry uncertain operation | Reuse the identical request ID and payload; repeated submissions return the persisted outcome |

Publish capability discovery keyed by contract version. EEP must keep personal-email mutation support off until v2 capabilities and end-to-end behavior have been validated. Integration secrets stay on the backends. Responses must omit OTP values, coordinates, tokens and unrelated employee attributes. Changes to compatibility, state names or history behavior require explicit version negotiation.
