# Security Summary

**Reviewed Files**: 52
**Issues Resolved**: 11

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Admin Login Email Disclosure | `src/pages/LoginPage.tsx` | 367 | The unauthenticated `/login?role=admin` screen rendered the literal Super Admin email address in public help copy. | Medium | Fixed | Replaced the literal address with generic guidance and removed the unused `ADMIN_EMAIL` import. |
| Admin Login Email Disclosure | `src/pages/SuperAdminPage.tsx` | 452 | Any signed-in non-admin user visiting `/admin` was shown the exact platform administrator email address. | Medium | Fixed | Replaced the email literal with generic administrator access messaging. |
| Slug Ownership Bypass | `firestore.rules` | 454 | `/slugs/{slug}` `create` verified `ownerId == request.auth.uid` without checking that `restaurantId` actually belonged to that user. | High | Fixed | Enforced `isRestaurantOwner(incoming().restaurantId)` or `getAfter(...)` batch ownership verification on `/slugs/{slug}` creation, plus subscription-checked active status. |
| User Email Spoofing in Rules | `firestore.rules` | 421, 435 | `/users/{userId}` `create` and self-`update` rules allowed writing or changing `email` to an arbitrary string not bound to the verified Firebase Auth token. | Medium | Fixed | Bound `incoming().email` to `request.auth.token.email` on create and to `existing().email` or `request.auth.token.email` on self-update. |
| Activity Log Forgery | `firestore.rules` | 855 | `/platformActivity/{activityId}` `create` allowed any verified user to spoof another `actorEmail` or attach an arbitrary `restaurantId`. | Medium | Fixed | Required `incoming().actorEmail == request.auth.token.email` and owner/staff/admin membership when `restaurantId` is supplied. |
| Reminder Status Reopening | `firestore.rules` | 833 | `/paymentReminders/{reminderId}` allowed owners to set `status: 'acknowledged'` even on already `resolved` reminders. | Low | Fixed | Restricted owner acknowledgment updates to documents whose `existing().status == 'unread'`. |
| Table Order Payment Consistency | `firestore.rules` | 744 | Public `/tableOrders` `create` allowed mismatched `paymentMethod` and `paymentStatus` combinations (e.g., `paymentMethod: 'none'` with `'payment_sent'`). | Low | Fixed | Coupled `paymentMethod == 'none'` with `paymentStatus == 'unpaid'` and `'upi'`/`'app_direct'` with `'payment_sent'`. |
| Unvalidated Website URL | `src/pages/dashboard/RestaurantProfileTab.tsx` | 86 | `websiteUrl` was persisted without running `isValidExternalUrl`, unlike `instagramUrl` and `googleMapsUrl`. | Medium | Fixed | Added `Website URL` to `urlFields` validation before saving restaurant profiles. |
| Malformed URI & Download Sinks | `src/lib/validation.ts` | 37, 157 | `sanitizeExternalUrl` accepted unvalidated `tel:`/`mailto:` payloads and control characters, and `downloadDataUrl` did not restrict allowed URI schemes. | Medium | Fixed | Added control-character rejection, strict regex checks for `tel:`/`mailto:`, backslash checks for relative paths, and `data:image/`/`blob:` enforcement in `downloadDataUrl`. |
| Client Error Metadata Leakage | `src/lib/firebase.ts` | 65 | `handleFirestoreError` serialized user `email` and `providerInfo` emails into thrown `Error` JSON payloads. | Low | Fixed | Removed email and provider-email fields from `FirestoreErrorInfo` while preserving non-PII `uid` and verification flags. |
| Missing Server Rate Limit & Headers | `server.ts` | 53, 82 | Express lacked defensive HTTP headers, had `x-powered-by` enabled, did not rate-limit `/api/dish-assistant`, and fell through unknown `/api/*` paths to HTML. | Medium | Fixed | Disabled `x-powered-by`, added `nosniff`/`Referrer-Policy`/`Permissions-Policy` headers (preserving iframe preview), added a 40 req/min per-IP `/api` rate limiter, and added a JSON 404 handler for `/api/*`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Dependency Supply Chain | `bun.lock` | `bun audit` checked all 502 resolved dependencies with zero known vulnerabilities. |
| Server-Side AI Credentials | `server.ts` | `GEMINI_API_KEY` is read strictly on the Express backend via `process.env.GEMINI_API_KEY` and never shipped in Vite client bundles. |
| Client Rendering & DOM Sinks | `src/` | React JSX auto-escaping is used throughout with zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function` sinks. |
| Multi-Tenant Firestore Isolation | `firestore.rules` | Default-deny root rule, explicit `hasOnly` schema allowlists, path-ID regex guards, and server-timestamp checks protect owner, waiter, and admin collections. |
| Role-Gated Access & Subscription Enforcement | `firestore.rules` | Restaurant pages default to `isActive == false` and starter `pending_approval` plan until approved by a Super Admin (`isAdmin()`). |

---

## PoC Verification

### 1. Public Exposure of Super Admin Email on Login and Gate Screens
#### Summary
| Field | Value |
|---|---|
| Issue Type | Sensitive Account Identity Disclosure |
| Impact | Medium |
| Affected File | `src/pages/LoginPage.tsx:367`, `src/pages/SuperAdminPage.tsx:452` |
| Test Scenario | Unauthenticated visit to `/login?role=admin` or signed-in non-admin visit to `/admin` |

#### How It Was Fixed
Removed `ADMIN_EMAIL` interpolation from the public Admin login note and the unauthorized Super Admin gate view.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | User navigates to `/login?role=admin` without signing in | `LoginPage` renders portal instructions |
| 2 | Reaches `src/pages/LoginPage.tsx:367` | Renders generic copy: `Sign in with the authorized platform administrator Google account to open /admin.` |
| 3 | Non-admin signed-in user visits `/admin` (`src/pages/SuperAdminPage.tsx:452`) | Displays generic restriction copy without exposing the admin email address |

#### Conclusion
**Fix Verified** - Neither unauthenticated visitors nor non-admin users can enumerate the platform administrator's login email from the UI.

---

### 2. Cross-Tenant `/slugs/{slug}` Hijacking in Firestore Rules
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Ownership Authorization Check |
| Impact | High |
| Affected File | `firestore.rules:454-464`, `src/lib/firestoreService.ts:538-555` |
| Test Scenario | Signed-in attacker submits `create` on `/slugs/hijacked-slug` with `{ ownerId: attackerUid, restaurantId: victimRestaurantId }` |

#### How It Was Fixed
Updated `/slugs/{slug}` `allow create` to verify either `isRestaurantOwner(incoming().restaurantId)` or `getAfter(/databases/$(database)/documents/restaurants/$(incoming().restaurantId)).data.ownerId == request.auth.uid`, while `updateRestaurant` resolves the real `ownerId` before writing a renamed slug.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Attacker attempts `setDoc(doc(db, 'slugs', 'hijacked-slug'), { restaurantId: victimId, ownerId: attackerUid, ... })` | Request enters `/slugs/{slug}` `allow create` |
| 2 | Evaluates ownership at `firestore.rules:457-459` (`isRestaurantOwner` and `getAfter(...).data.ownerId == request.auth.uid`) | Victim restaurant `ownerId` does not match `attackerUid` |
| 3 | Final result | **Denied (`PERMISSION_DENIED`)**, while legitimate owner batch creation still succeeds |

#### Conclusion
**Fix Verified** - Attackers can no longer map a new slug to another owner's `restaurantId`, and legitimate owners cannot write empty `ownerId` values on slug rename.

---

### 3. Spoofed Email Claims & Forged Platform Activity Records
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Token-Claim & Resource Binding |
| Impact | Medium |
| Affected File | `firestore.rules:421,435,855-862` |
| Test Scenario | Signed-in user writes `email: "admin@victim.com"` on `/users/{uid}` or creates `/platformActivity/{id}` with forged `actorEmail` and unrelated `restaurantId` |

#### How It Was Fixed
Bound `incoming().email` to `request.auth.token.email` (or `existing().email` on update) in `/users/{userId}`, and enforced `actorEmail == request.auth.token.email` plus owner/staff/admin membership for `restaurantId` in `/platformActivity/{activityId}`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | User attempts to create/update `/users/{uid}` or `/platformActivity/{id}` with forged email or foreign `restaurantId` | Request reaches rule evaluation |
| 2 | Checked against `firestore.rules:421,435` and `firestore.rules:857-861` | Forged `email`/`actorEmail` does not match `request.auth.token.email`, and user lacks role on `restaurantId` |
| 3 | Final result | **Denied (`PERMISSION_DENIED`)** |

#### Conclusion
**Fix Verified** - Verified users can only record their token-authenticated email and activity on venues where they hold owner, staff, or admin privileges.

---

### 4. Unvalidated Profile URLs, Malformed URI Schemes, and Download Sink Guards
#### Summary
| Field | Value |
|---|---|
| Issue Type | Insufficient URL & Download Input Validation |
| Impact | Medium |
| Affected File | `src/pages/dashboard/RestaurantProfileTab.tsx:86-93`, `src/lib/validation.ts:37-54,157-167` |
| Test Scenario | Submitting `javascript:alert(1)` in `websiteUrl`, `mailto:a@b.com\r\nBcc:evil@x.com`, or calling `downloadDataUrl("javascript:alert(1)", "x")` |

#### How It Was Fixed
Added `websiteUrl` validation to `RestaurantProfileTab.tsx`, added control-character rejection and strict regex checks for `tel:`/`mailto:` and `/` paths in `sanitizeExternalUrl`, and restricted `downloadDataUrl` to `data:image/` and `blob:` URIs with sanitized filenames.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Payload `javascript:alert(1)` is entered in `websiteUrl` and saved | Caught at `RestaurantProfileTab.tsx:86-91` via `isValidExternalUrl` and blocked |
| 2 | Payload `mailto:a@b.com\r\nBcc:evil@x.com` enters `sanitizeExternalUrl` | Rejected by control-char regex at `src/lib/validation.ts:37` |
| 3 | Non-image URL enters `downloadDataUrl` | Early return at `src/lib/validation.ts:158-160` prevents link click |

#### Conclusion
**Fix Verified** - Unsafe schemes, control characters, and unapproved download URIs are rejected before persistence or DOM execution.

---

### 5. Express Server Hardening & API Abuse Throttling
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Rate Limiting & Security Headers |
| Impact | Medium |
| Affected File | `server.ts:49-91,277-279` |
| Test Scenario | Sending >40 `POST /api/dish-assistant` requests in 60s from one IP, or requesting `/api/nonexistent` |

#### How It Was Fixed
Added a 40 requests/minute per-IP limiter (`apiRateLimiter`), disabled `x-powered-by`, added `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` headers (omitting frame-blocking headers so iframe preview continues working), and added a JSON 404 fallback on `/api`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Client sends 41st `POST /api/dish-assistant` within 60 seconds | Middleware intercepts at `server.ts:90` (`apiRateLimiter`) |
| 2 | Request counter exceeds `API_RATE_MAX_REQUESTS` (`server.ts:67-73`) | Returns HTTP `429` with `Retry-After` before `getGeminiClient()` or Gemini API is invoked |
| 3 | Client requests unknown `/api/unknown` route (`server.ts:277-279`) | Returns structured HTTP `404` JSON error |

#### Conclusion
**Fix Verified** - Automated floods against `/api/dish-assistant` are throttled server-side, responses include baseline security headers, and unknown API routes return JSON 404 errors.
