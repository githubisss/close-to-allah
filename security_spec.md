# Security Specification — Tasbih Daily Dhikr & Streak Tracker

## 1. Data Invariants
1. **Strict Owner Isolation**: A user may only read, create, update, or delete their own `/users/{userId}` document and `/users/{userId}/dailyLogs/{dateKey}` subcollection. No blanket signed-in reads exist anywhere.
2. **Email Verification Gate**: All authenticated read/write operations require `request.auth.token.email_verified == true`.
3. **Immutable Identity & Timestamps**: `ownerId`, `dateKey`, and `createdAt` cannot be modified after creation. `createdAt` on create and `updatedAt` on update must strictly equal `request.time`.
4. **No Shadow Fields**: Strict key checks (`hasAll` + `hasOnly`) block arbitrary injected fields on both `create` and `update` (including nested `goals` and `preferences` maps).
5. **Arithmetic Integrity**: On every `DailyDhikrLog` write, `totalCount` must strictly equal `subhanallah + alhamdulillah + allahuAkbar + astaghfirullah`, and every individual count must be an integer between `0` and `100000`.
6. **Path Variable Hardening**: `userId` must match `^[a-zA-Z0-9_\-]+$` (max 128 chars) and `dateKey` must match `^[0-9]{4}-[0-9]{2}-[0-9]{2}$` and match `incoming().dateKey`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-user read**: User B attempts `get /users/userA`.
2. **Cross-user subcollection list**: User B attempts `list /users/userA/dailyLogs`.
3. **Spoofed ownerId on create**: User A creates `/users/userA/dailyLogs/2026-12-26` with `ownerId: "userB"`.
4. **Shadow field on profile create**: User A creates `/users/userA` with extra field `isAdmin: true`.
5. **Unverified email token**: User with `email_verified: false` attempts to write `/users/userA`.
6. **Bad dateKey format / path poisoning**: User A creates `/users/userA/dailyLogs/not-a-date` or 1,500-char ID.
7. **Mismatched dateKey body vs path**: Document path `2026-12-26` with body `dateKey: "2026-12-25"`.
8. **Tampered totalCount**: `subhanallah: 10, alhamdulillah: 0, allahuAkbar: 0, astaghfirullah: 0, totalCount: 9999`.
9. **Negative or float count**: `subhanallah: -5` or `subhanallah: 12.5`.
10. **Client-forged timestamp**: `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
11. **Mutating immutable ownerId/createdAt on update**: User A updates `/users/userA/dailyLogs/2026-12-26` changing `ownerId`.
12. **Out-of-bounds goal / shadow key inside nested map**: `goals: { subhanallah: 999999, extra: 1 }`.
