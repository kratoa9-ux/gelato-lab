# Gelato Lab Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. All user data lives under `/users/{userId}` and can only be read or written by the authenticated, email-verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. PII (`email`) is strictly isolated into `/users/{userId}/private/{docId}` (`docId == "info"`).
3. Every document ID (`userId`, `docId`, `itemId`, `orderId`, `messageId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
4. Every string field is strictly bounded with `.size()`; every array (`sourceUrls`) is strictly bounded (`<= 8`) with element type checks.
5. `createdAt` and `updatedAt` timestamps must match `request.time`; `createdAt`, `uid`, `userId`, and `id` are immutable after creation.
6. Tasting orders (`/users/{userId}/orders/{orderId}`) only allow valid forward status transitions (`Submitted -> Preparing -> Out for Delivery -> Delivered`) and lock permanently once `Delivered`.
7. Order status updates (`/users/{userId}/orderStatusUpdates/{updateId}`) are immutable once created and require an existing or atomically created parent order (`existsAfter`).
8. `allow list` rules validate `resource.data.userId == request.auth.uid` directly without `get()`/`exists()` lookups.

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated Create**: `{ "id": "item-1", "userId": "u1", "flavourId": "berry-rose", "flavourLabel": "BERRY / ROSE", "scoopsCount": 2, "notes": "", "createdAt": "REQUEST_TIME", "updatedAt": "REQUEST_TIME" }` with `auth = null` -> PERMISSION_DENIED.
2. **Unverified Email Write**: Same payload with `auth = { uid: "u1", token: { email_verified: false } }` -> PERMISSION_DENIED.
3. **Cross-User Spoofing**: User `u2` writing to `/users/u1/tastingBox/item-1` with `userId: "u1"` -> PERMISSION_DENIED.
4. **Ghost Field Shadow Injection**: Creating `TastingBoxItem` with extra field `"isAdmin": true` -> PERMISSION_DENIED (`hasOnly` check).
5. **ID Poisoning**: Writing to `/users/u1/tastingBox/../../etc/passwd` or 200-char ID -> PERMISSION_DENIED (`isValidId`).
6. **Value Type Poisoning**: Updating `scoopsCount` to `"lots"` or `99` (above max 6) -> PERMISSION_DENIED.
7. **Timestamp Forgery**: Creating `TastingOrder` with client-supplied past `createdAt` instead of `request.time` -> PERMISSION_DENIED.
8. **Immutable Field Mutation**: Updating `TastingBoxItem` to change `flavourId` or `createdAt` -> PERMISSION_DENIED.
9. **Terminal Order Tampering**: Updating an existing `TastingOrder` (`status == 'submitted'`) -> PERMISSION_DENIED.
10. **PII Cross-Read**: User `u2` reading `/users/u1/private/info` -> PERMISSION_DENIED.
11. **Oversized Text / Denial of Wallet**: Creating `ConciergeMessage` with `text` > 4000 chars or `sourceUrls` > 8 items -> PERMISSION_DENIED.
12. **Array Element Poisoning**: Creating `ConciergeMessage` with `sourceUrls: [12345]` -> PERMISSION_DENIED.
