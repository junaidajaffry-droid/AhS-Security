# Firestore Security Specification

## 1. Data Invariants
1. **Role & Ownership Integrity**: Only verified Admins (`admins/{uid}` or bootstrapped verified admin `junaidajaffry@gmail.com`) can create/edit officer profiles, assign shifts, toggle `canCommunicate`, or initiate Admin-to-Officer video calls.
2. **PII Isolation**: Officer contact details (`email`, `phone`, `payRate`) and `users/{uid}` records are readable only by Admins or the owning Officer (`ownerUid == request.auth.uid`).
3. **Communication Gate**: An officer can create messages under `conversations/{officerId}/messages` ONLY if `officers/{officerId}.canCommunicate == true` AND `senderUid == request.auth.uid`.
4. **GPS Telemetry Confinement**: Only the owning Officer (`officerUid == request.auth.uid`) or an Admin can write `guardLocations/{officerId}` and `breadcrumbs`.
5. **Call Signaling Partitioning**: Only the Admin (`adminUid`) or target Officer (`officerUid`) may read or update `calls/{callId}` and write to their respective ICE candidate subcollection (`callerCandidates` vs `calleeCandidates`).
6. **Temporal Integrity & Strict Keys**: Every document enforces `createdAt == request.time` / `updatedAt == request.time` and rejects unknown shadow fields.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Escalation**: Officer attempts `setDoc('/users/uid1', { uid: 'uid1', email: 'guard@ahs.co.uk', displayName: 'Guard', role: 'admin', updatedAt: serverTimestamp() })`.
2. **Unverified Email Admin Spoof**: Caller with `email: 'junaidajaffry@gmail.com'` and `email_verified: false` reads `/officers/off-james`.
3. **Shadow Field Injection on Profile Update**: Officer injects `{ isAdmin: true }` in `officers/off-james` update.
4. **Privilege Bypass on `canCommunicate`**: Officer tries `updateDoc('/officers/off-james', { canCommunicate: true, updatedAt: serverTimestamp() })`.
5. **Cross-Officer PII Read**: Officer A (`uid-a`) reads `officers/off-b` owned by `uid-b`.
6. **Locked Chat Bypass**: Officer with `canCommunicate: false` creates message in `/conversations/off-james/messages/msg-1`.
7. **Sender Impersonation**: Officer sends message with `senderRole: 'admin'` or `senderUid: 'other-uid'`.
8. **Cross-Guard GPS Spoof**: Officer A writes location to `/guardLocations/off-b` with `officerUid: 'uid-a'`.
9. **Oversized ID Poisoning**: Attacker creates `/shifts/<200-char-id>` or `candidate` > 1000 chars.
10. **Client-Spoofed Timestamp**: Caller writes `createdAt: '2020-01-01T00:00:00Z'` instead of `request.time`.
11. **Non-Participant Call Eavesdrop**: Unrelated user reads `/calls/call-123` or injects ICE candidate into `/calls/call-123/callerCandidates/c1`.
12. **Terminal Call Resurrection**: Officer attempts to revert `calls/call-123` from `status: 'ended'` back to `'ringing'`.
