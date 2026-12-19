# FieldMate Lite – Firestore Security Specification

## 1. Data Invariants
1. **Strict Per-User Isolation**: Every document lives under `/users/{userId}` and can only be read, listed, created, updated, or deleted when `request.auth != null`, `request.auth.uid == userId`, and `request.auth.token.email_verified == true`.
2. **Owner Identity Integrity**: On every document write, `ownerId` must equal `request.auth.uid` and can never be reassigned on update.
3. **Document ID Hardening**: All path variables (`userId`, `customerId`, `recoveryCustomerId`, `historyId`, `recoveryId`) must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` characters.
4. **No Shadow Fields**: `create` rules enforce exact required and allowed key sets (`hasAll` + `hasOnly`); `update` rules enforce `affectedKeys().hasOnly(...)` on every action branch.
5. **Server Timestamps**: `createdAt` equals `request.time` on create and is immutable; `updatedAt` equals `request.time` on create and update.
6. **Parent Existence Gate**: Subcollection records (`customers`, `recoveryCustomers`, `recoveries`) verify the parent `/users/{userId}` exists; `history` entries verify parent `/users/{userId}/recoveryCustomers/{recoveryCustomerId}` exists.
7. **Append-Only Audit History**: Modification history items under `recoveryCustomers/{recoveryCustomerId}/history/{historyId}` cannot be updated or deleted once recorded.
8. **Soft Reversal Preserves Original Dates**: When a payment entry is reversed (`reversed: true`), `originalCollectionDate` and `createdAt` remain preserved.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Read**: User B attempts `get /users/userA/customers/CUST-1`. Expected: `PERMISSION_DENIED`.
2. **Cross-User List**: User B attempts `list /users/userA/recoveries`. Expected: `PERMISSION_DENIED`.
3. **Unverified Email Spoof**: User with `email_verified: false` attempts `setDoc /users/userA`. Expected: `PERMISSION_DENIED`.
4. **Identity Spoofing on Create**: User A attempts `create /users/userA/customers/CUST-2` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
5. **Shadow Field Injection**: User A attempts `create /users/userA/customers/CUST-3` with extra field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
6. **Value Poisoning on Update**: User A attempts `update /users/userA/customers/CUST-1` setting `name` to a 5,000-character string. Expected: `PERMISSION_DENIED`.
7. **ID Poisoning**: User A attempts `create /users/userA/customers/bad$id%20name`. Expected: `PERMISSION_DENIED`.
8. **Negative Loan / Payment Amount**: User A attempts `create /users/userA/recoveries/REC-1` with `amount: -500`. Expected: `PERMISSION_DENIED`.
9. **Client-Spoofed Timestamp**: User A attempts `create /users/userA/customers/CUST-4` with `createdAt: "2020-01-01T00:00:00Z"`. Expected: `PERMISSION_DENIED`.
10. **Immutable Field Tamper**: User A attempts `update /users/userA/recoveries/REC-1` changing `ownerId` or `createdAt`. Expected: `PERMISSION_DENIED`.
11. **History Tampering**: User A attempts `update` or `delete` on `/users/userA/recoveryCustomers/FM-1/history/HIS-1`. Expected: `PERMISSION_DENIED`.
12. **Orphaned History Entry**: User A attempts `create /users/userA/recoveryCustomers/NON_EXISTENT/history/HIS-2`. Expected: `PERMISSION_DENIED`.
