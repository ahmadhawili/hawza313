# Security Specification & Payload-First TDD (`الحوزة العلمية`)

## 1. Data Invariants
1. **Default-Deny Safety Net**: Any unmatched Firestore path is denied for both read and write.
2. **Verified Admin & Role Source of Truth**: Admin privileges derive strictly from either the bootstrapped verified admin email (`ahmadhawili2012@gmail.com` with `email_verified == true`) or an existing `/admins/{uid}` document. Users cannot self-assign `admin` or `teacher` roles on `/users/{uid}` or `/workspaces/{workspaceId}/members/{uid}`.
3. **Master Gate & Workspace Scoping**: Every subcollection document under `/workspaces/{workspaceId}/...` requires parent workspace existence and active membership (`isWorkspaceMember(workspaceId)`) or `isAdmin()`, and every `list` rule enforces `resource.data.workspaceId == workspaceId` (plus `resource.data.studentUid == request.auth.uid` for student-scoped collections).
4. **PII Isolation**: Sensitive fields (`phone`, `pin`, `email`) are isolated in `/workspaces/{workspaceId}/directory_private/{personId}` and readable only by `isAdmin()` or the linked owner (`resource.data.linkedUid == request.auth.uid`).
5. **Terminal State Locking**: Once a `leaveRequest` moves from `'pending'` to `'approved'` or `'rejected'`, non-admin users cannot overwrite its terminal state.
6. **Temporal Integrity & Immutability**: Server timestamps (`request.time`) are mandated on `createdAt`/`updatedAt`, and immutable identifiers (`id`, `workspaceId`, `createdAt`, `studentId`) cannot be altered on updates.
7. **Append-Only Audit Logs**: `auditLogs` cannot be updated or deleted by any client.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Admin Role** on `CREATE /users/{uid}`: `{ uid: "u1", role: "admin", ... }` -> DENIED.
2. **Unverified Admin Email Spoof** on `GET /workspaces/hawza_main/directory_private/usr_s_1` with `email_verified: false` -> DENIED.
3. **Shadow Ghost Field Injection** on `CREATE /workspaces/hawza_main/levels/lvl_x`: `{ ..., isSuperAdmin: true }` -> DENIED (`hasOnly`).
4. **Path ID Poisoning (1.5KB junk ID)** on `CREATE /workspaces/hawza_main/levels/aaaa...` -> DENIED (`isValidId`).
5. **Unbounded Array Attack** on `CREATE /workspaces/hawza_main/subjects/sub_x` with 15 `teacherIds` -> DENIED (`size() <= 10`).
6. **Student Reading Another Student's Grades** on `GET /workspaces/hawza_main/grades/grd_1` where `studentUid != request.auth.uid` -> DENIED.
7. **Student Modifying Own Grade** on `UPDATE /workspaces/hawza_main/grades/grd_1` -> DENIED.
8. **Student Reading Private PII Directory** on `GET /workspaces/hawza_main/directory_private/usr_s_2` -> DENIED.
9. **Client-Forged Timestamp** on `CREATE /workspaces/hawza_main/leaveRequests/req_1` with client-provided `createdAt != request.time` -> DENIED.
10. **Leave Request State Shortcut** on `CREATE /workspaces/hawza_main/leaveRequests/req_2` with `status: "approved"` by a student -> DENIED.
11. **Terminal State Tampering** on `UPDATE /workspaces/hawza_main/leaveRequests/req_approved` by a teacher changing `approved` back to `pending` -> DENIED.
12. **Audit Log Tampering** on `DELETE /workspaces/hawza_main/auditLogs/log_1` -> DENIED.
