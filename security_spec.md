# Firestore Security Specification

## Data Invariants
1. Only a verified admin (`request.auth.token.email_verified == true` and matching bootstrapped admin email `improvemomento@gmail.com` or an `/admins/{uid}` record) can create, update, or delete portfolio content (`/portfolio/site`, `/works/{workId}`, and `/videos/{videoId}`).
2. Visitors can read `/portfolio/site` (`get` only), `/works/{workId}` (`get`, `list`), and `/videos/{videoId}` (`get`, `list`), none of which store private user PII.
3. `/admins/{uid}` is strictly readable only by the matching verified user (`request.auth.uid == uid`), with all client writes denied.
4. All document IDs are validated with `isValidId()` (`^[a-zA-Z0-9_-]+$`, max 128 chars).
5. Every string field is bounded by `.size()` limits, every array (`services`, `moodCards`, `stats`, `projectNeeds`) is bounded in size (`<= 12` or `<= 6`), `VideoItem` strictly enforces YouTube-only URLs and 11-character `youtubeId` format, and timestamps (`createdAt`, `updatedAt`) must equal `request.time`.

## Adversarial Test Cases ("Dirty Dozen")
1. Unauthenticated write to `/portfolio/site` -> `PERMISSION_DENIED`.
2. Signed-in non-admin user attempts to update `/portfolio/site` -> `PERMISSION_DENIED`.
3. Signed-in admin with `email_verified: false` attempts to write `/works/w1` or `/videos/v1` -> `PERMISSION_DENIED`.
4. Shadow field injection (`isAdmin: true`) on `/portfolio/site` update -> `PERMISSION_DENIED` (`hasOnly` check).
5. Oversized string (> 1000 chars) in `aboutParagraph1` -> `PERMISSION_DENIED`.
6. Invalid `artClass` (`a9` instead of `a0`..`a5`) in `/works/w1` -> `PERMISSION_DENIED`.
7. Non-YouTube `youtubeUrl` (e.g., `https://vimeo.com/12345`) or malformed `youtubeId` in `/videos/v1` -> `PERMISSION_DENIED`.
8. Client-forged `updatedAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`.
9. Mutating `createdAt` on `/works/w1` or `/videos/v1` update -> `PERMISSION_DENIED`.
10. Unbounded `services` array (> 12 entries) -> `PERMISSION_DENIED`.
11. Document ID poisoning (`/videos/..%2Fadmins`) -> `PERMISSION_DENIED` (`isValidId`).
12. `list` query on `/portfolio` collection or unauthenticated read on `/admins` -> `PERMISSION_DENIED`.
