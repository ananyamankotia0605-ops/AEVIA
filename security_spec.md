# AEVIA Firestore Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Owner Isolation**: All student data (`/users/{userId}/...`) belongs exclusively to `userId`. No student can read, list, create, update, or delete another student's profile, PII, syllabi, PYQ reports, study plans, quizzes, mock exams, viva sessions, flashcards, or usage logs.
2. **Verified Identity & Server Timestamps**: All writes require `request.auth != null` with `request.auth.token.email_verified == true` and enforce `createdAt == request.time` on creation and `updatedAt == request.time` on updates.
3. **PII Isolation**: User email is isolated in `/users/{userId}/private/info` and restricted strictly to `isOwner(userId) || isAdmin()`.
4. **Immutable Ownership & Terminal Exam State**: `uid` / `ownerId` and `createdAt` can never change on update. Once a `mockExams/{examId}` reaches `status == 'submitted'`, non-admin users cannot overwrite the evaluated score.
5. **Strict RBAC for Admin**: Admin access is gated by `/admins/{request.auth.uid}` or verified bootstrap email `ananyamankotia06.05@gmail.com` (`email_verified == true`). Students cannot create `/admins` documents or modify `/platformConfig/{configId}`.
6. **Strict Schema & Size Bounds**: Every document enforces `keys().hasAll(...)` + `keys().hasOnly(...)`, string `.size()` bounds, `isValidId()` path validation, and bounded array `.size() <= MAX`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Profile Create**: `{ uid: attacker, ..., isAdmin: true }` -> Rejected by `hasOnly(...)`.
2. **Identity Spoofing on Syllabus Create**: User A writes to `/users/userB/syllabi/s1` with `ownerId: 'userB'` -> Rejected by `isOwner(userId)` + `ownerId == request.auth.uid`.
3. **Unverified Email Write**: Signed-in user with `email_verified: false` writes profile -> Rejected by `isVerified()`.
4. **Admin Email Spoof**: User with `email: 'ananyamankotia06.05@gmail.com'` and `email_verified: false` reads `/platformConfig` or writes `/admins` -> Rejected by `email_verified == true`.
5. **ID Poisoning**: Document ID of 200 characters or containing `..` or `$` -> Rejected by `isValidId()`.
6. **Timestamp Forgery**: Client sends `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` -> Rejected by `createdAt == request.time`.
7. **Immutable Owner Tampering**: Updating a studyPlan's `ownerId` or `createdAt` -> Rejected by `affectedKeys().hasOnly(...)` + immutability check.
8. **Terminal Mock Exam Re-grading**: Updating `scoreObtained` after `mockExams/{examId}.status == 'submitted'` -> Rejected by terminal state lock.
9. **Value Type Poisoning**: Updating `dailyHours` to a 50KB string instead of `number` -> Rejected by `isValidUserProfile(incoming())`.
10. **PII Cross-Read**: Student A reads `/users/studentB/private/info` -> Rejected by `isOwner(userId) || isAdmin()`.
11. **Privilege Escalation on Platform Config**: Student writes `/platformConfig/settings` -> Rejected by `isAdmin()`.
12. **Blanket List Scraping**: Student runs collection-level `list` on `/users` -> Rejected by `isAdmin()` / `resource.data.uid == request.auth.uid`.
