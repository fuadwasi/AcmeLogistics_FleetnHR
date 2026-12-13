# QA Checkpoints

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** QA checkpoints and regression suite
**Version:** 1.1
**Date:** 2026-12-13
**Status:** Approved for design
**Owner:** Fuad Hasan, learner

These checkpoints turn the acceptance criteria in `user-stories.md` into a
regression suite. Every row names the test that enforces it. A checkpoint without
an automated test is a release blocker unless the row says inspection.

## 1. How to run the suite

```text
make install      # restore API, install console dependencies
make run          # start SQL Server and the API
make test         # unit, API, Playwright and coverage
make lint         # dotnet format, Angular lint, Prettier check
```

The API tests use a real SQL Server database created per run, not an in-memory
provider, so query filters, row-level security, indexes and migrations are
exercised. The Playwright configuration starts the API and the console.

## 2. Build and submission checkpoints

| ID | Checkpoint | Requirement | Test | Level |
|---|---|---|---|---|
| QA-001 | A clean clone starts SQL Server and the API with the documented commands and health responds | FR-OPS-01, NFR-13 | `Build_WhenCleanClone_RunsWithOneCommand` | Build |
| QA-002 | Migrations apply to an empty database and to a database already at the previous migration | FR-OPS-02, NFR-15 | `Seed_WhenDatabaseEmpty_IsIdempotent` | Integration |
| QA-003 | The seed is idempotent and creates three companies, users, 80 vehicles, 110 drivers, documents on both sides of expiry, bilingual templates and two rules | FR-OPS-02 | `Seed_WhenDatabaseEmpty_IsIdempotent` | Integration |
| QA-004 | The committed OpenAPI matches every route and contains request and response examples | FR-API-05 | `OpenApi_WhenComparedToRoutes_MatchesEveryEndpoint` | Contract |
| QA-005 | `make test` runs unit, API and Playwright suites and writes coverage | FR-OPS-01, NFR-11 | `Test_WhenMakeTest_RunsAllSuitesAndCoverage` | Build |
| QA-006 | `make lint` reports no compiler warning and no linter finding | NFR-10 | `Lint_WhenRun_ReportsNothing` | Build |
| QA-007 | API line coverage is at least 80 percent and console coverage at least 65 percent | NFR-11 | `Test_WhenMakeTest_RunsAllSuitesAndCoverage` | Build |
| QA-008 | The git history contains no password, key or token | FR-OPS-04, NFR-04 | `SecretScan_WhenHistoryScanned_FindsNoSecret` | Inspection |

## 3. Identity and access checkpoints

| ID | Checkpoint | Requirement | Test | Level |
|---|---|---|---|---|
| QA-010 | Valid credentials return an access token and a refresh token | FR-AUTH-01, US-01 | `Auth_WhenValidCredentials_ReturnsTokens` | API |
| QA-011 | Five wrong passwords lock the account for 15 minutes and write an audit row | FR-AUTH-02, US-01 | `Auth_WhenFiveFailures_LocksAndAudits` | API |
| QA-012 | Logout revokes the refresh token and a reuse returns 401 | FR-AUTH-03, US-01 | `Auth_WhenLogout_RevokesRefreshToken` | API |
| QA-013 | A missing token returns 401; a malformed or expired token returns 401 | FR-SCP-02, US-03 | `Auth_WhenTokenMissing_Returns401` | API |
| QA-014 | An authenticated caller with the wrong role returns 403 | FR-SCP-02, US-03 | `Auth_WhenRoleNotPermitted_Returns403` | API |
| QA-015 | A company administrator creates a user only in their own company | FR-AUTH-04, US-02 | `Users_WhenCompanyAdminCreatesUser_Succeeds` | API |
| QA-016 | A duplicate email in the company returns 409 `DUPLICATE_EMAIL` | FR-AUTH-05, US-02 | `Users_WhenDuplicateEmail_ReturnsConflict` | API |
| QA-017 | A deactivated user cannot sign in, reactivation restores sign-in and history is preserved | FR-AUTH-04, US-02 | `Users_WhenDeactivated_KeepsHistoryAndBlocksLogin`; `Users_WhenReactivated_SignsInAgain` | API |
| QA-018 | A driver reading another driver's trip receives 404, not 403 | FR-SCP-01, US-03 | `Driver_WhenReadsAnotherDriversTrip_ReturnsNotFound` | API |
| QA-019 | A user id from another company returns 404 | FR-TEN-03, US-02 | `Users_WhenOtherTenant_ReturnsNotFound` | API |
| QA-148 | A user cannot deactivate their own account | FR-AUTH-07, US-28 | `Users_WhenDeactivatingSelf_IsRejected` | API |
| QA-149 | The last active company administrator cannot be deactivated or demoted | FR-AUTH-08, US-29 | `Users_WhenDeactivatingLastCompanyAdmin_IsRejected` | API |

## 4. Tenancy and audit checkpoints

| ID | Checkpoint | Requirement | Test | Level |
|---|---|---|---|---|
| QA-020 | A vehicle in another company returns 404 | FR-TEN-01, US-04 | `VehicleRead_WhenOtherTenant_ReturnsNotFound` | API |
| QA-021 | A company value in a request body is ignored for scoping | FR-TEN-03, US-04 | `VehicleWrite_WhenBodyNamesOtherTenant_IgnoresTenant` | API |
| QA-022 | The background evaluator reads only the owning company's rows | FR-TEN-04, US-04 | `BackgroundEvaluation_WhenRun_ReadsOnlyOwningTenant` | Integration |
| QA-023 | A platform administrator without an explicit switch cannot read another company | FR-SCP-03, US-04 | `PlatformAdmin_WhenReadingWithoutSwitch_ReturnsNotFound` | API |
| QA-024 | A platform administrator switch is explicit and audited | FR-SCP-03, US-05 | `PlatformAdmin_WhenSwitchingTenant_IsAudited` | API |
| QA-025 | Every material change writes an audit row in the same transaction | FR-AUD-01, FR-AUD-02, US-05 | `Audit_WhenChangeCommitted_WritesAppendOnlyEntry` | Integration |
| QA-026 | Update or delete of an audit row is rejected | FR-AUD-03, US-05 | `Audit_WhenUpdateOrDeleteAttempted_IsRejected` | Integration |
| QA-027 | A company administrator sees only their company's audit | FR-AUD-01, US-05 | `Audit_WhenCompanyAdminQueries_SeesOwnCompanyOnly` | API |
| QA-159 | A duplicate tenant code returns 409 `DUPLICATE_TENANT_CODE` | FR-TEN-05, US-30 | `Tenants_WhenDuplicateCode_ReturnsConflict` | API and Integration |
| QA-160 | A non-platform caller cannot create or list tenants | FR-TEN-05, FR-SCP-02, US-30 | `Tenants_WhenNonPlatformCaller_ReturnsForbidden` | API |
| QA-161 | A platform administrator creates and lists client companies | FR-TEN-05, US-30 | `Tenants_WhenPlatformAdminCreatesCompany_Succeeds` | API and Integration |

## 5. Fleet and document checkpoints

| ID | Checkpoint | Requirement | Test | Level |
|---|---|---|---|---|
| QA-030 | A vehicle is created in the caller's company with a unique registration | FR-FLT-01, US-06 | `Vehicle_WhenCreated_IsScopedToCallerTenant` | API |
| QA-031 | A duplicate registration returns 409 | FR-FLT-01, US-06 | `Vehicle_WhenRegistrationDuplicated_ReturnsConflict` | API |
| QA-032 | A Bangla driver name round-trips as UTF-8 | FR-FLT-02, NFR-14, US-07 | `Driver_WhenBanglaNameSaved_RoundTripsUtf8` | API |
| QA-033 | A Bangla name is found by Bangla search | FR-API-03, US-07 | `Driver_WhenSearchByBanglaName_ReturnsMatch` | API |
| QA-034 | A missing preferred language returns 422 naming the field | FR-FLT-03, US-07 | `Driver_WhenPreferredLanguageMissing_Returns422` | API |
| QA-035 | A duplicate employee code returns 409 | FR-FLT-02, US-07 | `Driver_WhenEmployeeCodeDuplicated_ReturnsConflict` | API |
| QA-036 | A licence, registration or insurance becomes the one active document for its owner and type | FR-FLT-04, US-08 | `Document_WhenRecorded_BecomesActive` | API |
| QA-037 | Expiry before issue returns 422 and writes nothing | FR-FLT-06, US-08 | `Document_WhenExpiryBeforeIssue_Returns422` | API |
| QA-038 | A renewal supersedes the earlier document and keeps it readable | FR-FLT-04, US-08 | `Document_WhenRenewed_SupersedesAndKeepsHistory` | Integration |
| QA-039 | Status is valid, expiring, expired or missing at the requested Dhaka instant | FR-FLT-05, US-08 | `DocumentStatus_WhenEvaluatedInDhaka_ReturnsStatus` | Unit and API |
| QA-162 | A missing expiry or a future issue date returns 422 and writes nothing | FR-FLT-06, US-08 | `Document_WhenExpiryMissing_Returns422`; `Document_WhenIssueDateFuture_Returns422` | API |

## 6. Eligibility and assignment checkpoints

| ID | Checkpoint | Requirement | Test | Level |
|---|---|---|---|---|
| QA-040 | An expired licence returns 409 `DOCUMENT_EXPIRED` naming the licence, expiry and checked instant | FR-ELG-01, FR-ELG-04, US-09 | `Eligibility_WhenLicenceExpired_ReturnsDocumentExpired` | Unit and API |
| QA-041 | An expired registration returns 409 naming the registration | FR-ELG-01, FR-ELG-04, US-09 | `Eligibility_WhenRegistrationExpired_ReturnsDocumentExpired` | Unit and API |
| QA-042 | Expired insurance returns 409 naming the insurance | FR-ELG-01, FR-ELG-04, US-09 | `Eligibility_WhenInsuranceExpired_ReturnsDocumentExpired` | Unit and API |
| QA-043 | A refusal writes no assignment row | FR-ELG-04, US-09 | `Assignment_WhenRefused_WritesNoAssignment` | Integration |
| QA-044 | A planned start after the expiry instant is refused | FR-ELG-01, US-09 | `Assignment_WhenPlannedStartAfterExpiry_IsRefused` | Unit and API |
| QA-045 | A document expiring today in Dhaka is valid later that day | FR-ELG-02, US-10 | `Eligibility_WhenDocumentExpiresTodayDhaka_IsValid` | Unit |
| QA-046 | The same document is blocked at 00:00 Dhaka on the next day | FR-ELG-02, US-10 | `Eligibility_WhenDocumentExpiredAtMidnightDhaka_IsBlocked` | Unit |
| QA-047 | A missing or unparseable expiry blocks as invalid | FR-ELG-03, US-10 | `Eligibility_WhenExpiryMissing_IsBlockedAsInvalid` | Unit |
| QA-048 | A server clock in UTC still evaluates the Dhaka date | FR-ELG-07, US-10 | `Eligibility_WhenServerInUtc_EvaluatesInDhaka` | Unit |
| QA-049 | A document that expires between assignment and start blocks the start | FR-ELG-05, US-11 | `TripStart_WhenDocumentExpiredAfterAssignment_IsRefused` | API |
| QA-050 | A refused start leaves the trip planned or assigned with no start instant | FR-ELG-05, US-11 | `TripStart_WhenRefused_LeavesTripPlanned` | API |
| QA-051 | A valid start sets in progress, stores the UTC instant and the eligibility snapshot | FR-ASG-02, US-11 | `TripStart_WhenEligible_StartsAndStoresSnapshot` | API |
| QA-052 | A driver, vehicle or trip outside the company returns 404 | FR-ASG-05, US-09 | `Assignment_WhenDriverOrVehicleOtherTenant_ReturnsNotFound` | API |
| QA-053 | An expiry that is not after the issue date blocks as invalid | FR-ELG-03, US-10 | `Eligibility_WhenExpiryNotAfterIssue_IsBlockedAsInvalid` | Unit |
| QA-054 | A future expiry is valid | FR-ELG-03, US-10 | `Eligibility_WhenExpiryFuture_IsValid` | Unit |
| QA-163 | A future issue date blocks eligibility as invalid | FR-ELG-03, US-10 | `Eligibility_WhenIssueDateFuture_IsBlockedAsInvalid` | Unit |

## 7. Mobile and idempotency checkpoints

| ID | Checkpoint | Requirement | Test | Level |
|---|---|---|---|---|
| QA-060 | The day endpoint returns profile, assignment, trip, vehicle, documents, warnings and the Dhaka date in one call | FR-MOB-06, US-12 | `MobileDay_WhenCalled_ReturnsOneScreenPayload` | API |
| QA-061 | The day payload uses the Dhaka business date | FR-API-04, US-12 | `MobileDay_WhenCalled_ReturnsDhakaBusinessDate` | Unit and API |
| QA-062 | Another driver's day returns 404 | FR-MOB-07, US-12 | `MobileDay_WhenOtherDriver_ReturnsNotFound` | API |
| QA-063 | The same key and body replays the stored response | FR-MOB-03, US-13 | `TripStart_WhenSameKeyRepeated_ReturnsOriginalResponse` | API |
| QA-064 | Ten identical starts produce one transition and ten identical responses | FR-MOB-04, US-13 | `TripStart_WhenTenRetries_ProducesOneTransition` | API |
| QA-065 | The same key with a different body returns 409 and changes nothing | FR-MOB-03, US-14 | `TripStart_WhenSameKeyDifferentBody_ReturnsConflict` | API |
| QA-066 | A missing key returns 400 naming the header | FR-MOB-02, US-14 | `TripStart_WhenKeyMissing_ReturnsBadRequest` | API |
| QA-067 | A repeated completion does not change the completion instant | FR-MOB-05, US-15 | `TripComplete_WhenRepeated_DoesNotChangeCompletionInstant` | API |
| QA-068 | An unknown mobile version returns 404 and does not fall back | FR-MOB-01, US-15 | `Mobile_WhenUnknownVersion_ReturnsNotFound` | API |
| QA-069 | Another driver's completion returns 404 | FR-MOB-07, US-15 | `TripComplete_WhenOtherDriver_ReturnsNotFound` | API |

## 8. Rules and templates checkpoints

| ID | Checkpoint | Requirement | Test | Level |
|---|---|---|---|---|
| QA-070 | A complete draft saves | FR-RUL-01, US-16 | `Rule_WhenDraftValid_IsSaved` | API |
| QA-071 | Validation returns every error at once | FR-RUL-02, US-16 | `Rule_WhenDraftInvalid_ReturnsAllErrorsAtOnce` | Unit and API |
| QA-072 | An offset outside 0 to 180 or a cool-down outside 1 to 365 returns 422 naming the field | FR-RUL-02, US-16 | `Rule_WhenOffsetOrCoolDownOutOfRange_Returns422` | Unit and API |
| QA-073 | An unknown recipient role returns 422 naming the field | FR-RUL-02, US-16 | `Rule_WhenRecipientRoleUnknown_Returns422` | Unit and API |
| QA-074 | A missing Bangla template blocks publish | FR-RUL-03, FR-TPL-06, US-17 | `RulePublish_WhenBanglaTemplateMissing_IsRefused` | API |
| QA-075 | A conflicting published rule returns 409 and names the existing rule | FR-RUL-04, US-17 | `RulePublish_WhenConflictKeyExists_ReturnsConflict` | Integration |
| QA-076 | A published rule is immutable and a change creates version n+1 | FR-RUL-03, US-17 | `Rule_WhenPublished_IsImmutableAndNewVersionIncrements` | API |
| QA-077 | Disable requires a reason, stops evaluation and is audited | FR-RUL-05, US-17 | `Rule_WhenDisabled_StopsEvaluationAndAudits` | API |
| QA-078 | A template unapproved between save and publish blocks publish | FR-RUL-03, FR-TPL-06, US-17 | `RulePublish_WhenTemplateUnapprovedBetweenSaveAndPublish_IsRefused` | API |
| QA-079 | An unknown placeholder fails validation and rendering, and no letter is written | FR-TPL-02, US-18 | `TemplateRender_WhenPlaceholderUnknown_FailsWithoutLetter` | Unit |
| QA-080 | A script element is preserved as text and encoded in HTML, never executed | FR-TPL-03, US-18 | `TemplateRender_WhenScriptContent_IsEncodedNotExecuted` | Unit and security |
| QA-081 | A missing value at render fails and writes no letter | FR-TPL-04, US-18 | `TemplateRender_WhenValueMissing_FailsWithoutLetter` | Unit |
| QA-082 | English and Bangla templates with the same placeholders both render completely | FR-TPL-05, US-18 | `TemplateRender_WhenEnglishAndBangla_RendersBoth` | Unit |
| QA-164 | A missing English template blocks publish | FR-RUL-03, FR-TPL-06, US-17 | `RulePublish_WhenEnglishTemplateMissing_IsRefused` | API |

## 9. Letters and delivery checkpoints

| ID | Checkpoint | Requirement | Test | Level |
|---|---|---|---|---|
| QA-090 | A letter stores its rendered subject and body before any send | FR-LTR-01, FR-LTR-02, US-20 | `Letter_WhenIssued_StoresRenderedBodyBeforeSend` | Integration |
| QA-091 | A later template change does not alter a stored letter | FR-LTR-02, US-20 | `Letter_WhenTemplateChangesAfterIssue_KeepsOriginalBody` | Integration |
| QA-092 | A second letter inside the cool-down is suppressed with a reason and a lift date | FR-LTR-03, US-19 | `RuleEvaluation_WhenLetterInsideCoolDown_IsSuppressed` | Unit and Integration |
| QA-093 | A renewed document creates a new subject reference and may issue immediately | FR-LTR-03, US-19 | `RuleEvaluation_WhenSubjectReferenceChanges_SendsNewLetterInsideCoolDown` | Integration |
| QA-094 | A different driver receives a separate letter | FR-LTR-03, US-19 | `RuleEvaluation_WhenDifferentDriver_SendsSeparateLetters` | Integration |
| QA-095 | Ten evaluations on the fire date create one letter | FR-LTR-06, US-19 | `RuleEvaluation_WhenEvaluatedTenTimesOnFireDate_CreatesOneLetter` | Integration |
| QA-096 | A fire date that has arrived creates one letter | FR-RUL-06, US-21 | `RuleEvaluation_WhenFireDateReached_SendsOneLetter` | Unit and Integration |
| QA-097 | A missed fire date is caught up once on the next run | FR-RUL-06, US-21 | `RuleEvaluation_WhenJobMissesFireDate_SendsOnceOnNextRun` | Integration |
| QA-098 | A Friday or Saturday fire date dispatches on the next working day | FR-RUL-06, BRR-07, US-21 | `RuleEvaluation_WhenFireDateFallsOnWeekend_SendsNextWorkingDay` | Unit |
| QA-099 | A failed send retries with backoff and dead-letters after the maximum | FR-LTR-05, US-20 | `Outbox_WhenDeliveryFails_RetriesThenDeadLetters` | Integration |
| QA-100 | A dead letter is visible with its last error and can be resent | FR-LTR-05, US-20 | `Outbox_WhenDeadLettered_IsVisibleAndResendable` | API and Integration |
| QA-101 | A trip planned on Saturday is allowed; the weekend only affects working-day deadlines and letter dispatch | FR-ASG-06, US-21 | `Trip_WhenPlannedOnWeekend_IsAllowed` | API |
| QA-102 | A re-recorded document with the same business key does not create a new episode | FR-LTR-03, US-19 | `RuleEvaluation_WhenDocumentRerecordedWithSameBusinessKey_DoesNotCreateNewEpisode` | Integration |

## 10. Dry-run checkpoints

| ID | Checkpoint | Requirement | Test | Level |
|---|---|---|---|---|
| QA-110 | A dry run writes no letter, outbox, suppression or delivery-attempt row and sends no email | FR-DRY-04, US-22 | `DryRun_WhenRun_WritesNoLetterOutboxOrAttempt` | Integration |
| QA-111 | A suppressed candidate shows its reason and lift date | FR-DRY-02, US-22 | `DryRun_WhenSuppressed_ShowsReasonAndLiftDate` | API |
| QA-112 | The dry run and a live evaluation over the same fixture agree | FR-DRY-01, US-22 | `DryRun_WhenComparedToLive_Agrees` | Integration |
| QA-113 | The summary reports would-send, suppressed and skipped in plain language | FR-DRY-03, US-22 | `DryRun_WhenRun_ReturnsPlainLanguageCounts` | API and UI |

## 11. Cross-cutting API checkpoints

| ID | Checkpoint | Requirement | Test | Level |
|---|---|---|---|---|
| QA-120 | Search matches Bangla or English names | FR-API-03, US-23 | `Search_WhenBanglaOrEnglish_ReturnsMatches` | API |
| QA-121 | A search in company A does not return a company B record | FR-TEN-01, US-23 | `Search_WhenOtherTenant_ReturnsNoMatches` | API |
| QA-122 | `pageSize` above 100 is capped | FR-API-02, US-23 | `List_WhenPageSizeAbove100_IsCapped` | API |
| QA-123 | Sort and filter produce a stable page order | FR-API-02, US-23 | `List_WhenSortedAndFiltered_IsStable` | API |
| QA-124 | A validation failure returns 422 with a field map and no stack trace | FR-API-01, US-24 | `Error_WhenValidationFails_Returns422NamingFields` | API |
| QA-125 | A conflict returns 409 with a stable code and a correlation id | FR-API-01, US-24 | `Error_WhenConflict_Returns409StableCode` | API |
| QA-126 | A missing or foreign record returns 404 without confirming existence | FR-API-07, US-24 | `Error_WhenNotFound_Returns404WithoutLeak` | API |
| QA-127 | Instants are stored in UTC and returned with a Dhaka display value | FR-API-04, US-24 | `Time_WhenStored_IsUtcAndReturnedWithDhakaDisplay` | Unit and API |
| QA-128 | The committed OpenAPI matches every route and example | FR-API-05, US-24 | `OpenApi_WhenComparedToRoutes_MatchesEveryEndpoint` | Contract |
| QA-129 | The correlation id is accepted or generated, echoed and logged | FR-API-06, NFR-07 | `Error_WhenConflict_Returns409StableCode` | API and log review |
| QA-130 | Login, refresh and letter-triggering endpoints are rate limited | NFR-05 | Inspection and load test | Security |

## 12. UI checkpoints

| ID | Checkpoint | Requirement | Test | Level |
|---|---|---|---|---|
| QA-140 | Sign-in opens the role home and the menu shows only allowed actions | FR-CON-01, US-25 | `Ui_SignIn_ShowsRoleHome` | Playwright |
| QA-141 | A company administrator creates, edits and deactivates a user | FR-CON-01, US-25 | `Ui_UserCrud_CreatesEditsDeactivates` | Playwright |
| QA-142 | Dispatch shows the 409 refusal inline with document, expiry and checked time | FR-CON-01, US-25 | `Ui_Assignment_ShowsRefusalInline` | Playwright |
| QA-143 | Dry run shows would-send, suppressed and counts | FR-CON-01, US-25 | `Ui_DryRun_ShowsWouldSendAndSuppressed` | Playwright |
| QA-144 | Bangla text renders without transliteration | FR-CON-02, NFR-14, US-25 | `Ui_BanglaText_RendersWithoutTransliteration` | Playwright |
| QA-145 | Keyboard navigation reaches every action on sign-in and user screens | NFR-12 | `Ui_UserCrud_CreatesEditsDeactivates` | Playwright and review |
| QA-146 | A phone-width viewport keeps the ten screens usable | FR-CON-02 | `Ui_SignIn_ShowsRoleHome` | Playwright |
| QA-147 | Sign-in shows the role home, the lockout message and the deactivated message | FR-AUTH-06, US-27 | `Ui_SignIn_ShowsRoleHome`; `Ui_SignIn_WhenLockedOut_ShowsLockoutMessage`; `Ui_SignIn_WhenDeactivated_ShowsMessage` | Playwright |
| QA-150 | Users screen lists, creates, edits, deactivates and reactivates, and shows both guard refusals | FR-CON-03, US-31 | `Ui_Users_CreatesEditsDeactivatesReactivates` | Playwright |
| QA-151 | Vehicles screen shows registration and insurance status | FR-CON-04, US-32 | `Ui_Vehicles_ShowsDocumentStatus` | Playwright |
| QA-152 | Drivers screen shows Bangla and English names, licence status and language | FR-CON-05, US-32 | `Ui_Drivers_ShowsLicenceStatusAndLanguage` | Playwright |
| QA-153 | Documents screen records and renews, and shows the 422 field map | FR-CON-06, US-32 | `Ui_Documents_RecordsAndShowsSuperseded` | Playwright |
| QA-154 | Dispatch screen shows the 409 refusal and the eligibility snapshot | FR-CON-07, US-33 | `Ui_Assignment_ShowsRefusalInline` | Playwright |
| QA-155 | Rules screen validates, publishes, disables and shows the conflict refusal | FR-CON-08, US-33 | `Ui_Rules_ValidatesPublishesAndDisables` | Playwright |
| QA-156 | Dry run screen shows would-send, suppressed and counts | FR-CON-09, US-34 | `Ui_DryRun_ShowsWouldSendAndSuppressed` | Playwright |
| QA-157 | Letters screen shows the rendered body, attempts, dead letter and resend | FR-CON-10, US-34 | `Ui_Letters_ShowsBodyAndResends` | Playwright |
| QA-158 | Dashboard shows expiring documents, pending letters and dead letters | FR-CON-11, US-34 | `Ui_Dashboard_ShowsExpiringPendingAndDeadLetters` | Playwright |

## 13. Edge-case register

| Edge case | Checkpoint | Expected |
|---|---|---|
| Document expires at 23:59:59.999 Dhaka today | QA-045 | Valid |
| Document expires at 00:00:00.000 Dhaka tomorrow | QA-046 | Blocked |
| Server clock is UTC, local date differs | QA-048 | Dhaka decision |
| Missing expiry | QA-047 | Blocked as invalid |
| Expiry not after issue | QA-053 | Blocked as invalid |
| Future expiry | QA-054 | Valid |
| Planned start after expiry | QA-044 | Blocked |
| Document expires between assignment and start | QA-049 | Start blocked, trip unchanged |
| Retry after a dropped response | QA-063, QA-064 | One trip, identical response |
| Same key, different body | QA-065 | 409, no change |
| Missing idempotency key | QA-066 | 400 naming the header |
| Unknown mobile version | QA-068 | 404, no fallback |
| Repeated completion | QA-067 | Completion instant unchanged |
| Fire date on Friday or Saturday | QA-098 | Sunday dispatch |
| Missed job day | QA-097 | One catch-up, no burst |
| Renewed document inside the cool-down | QA-093 | New letter allowed |
| Same document re-recorded | QA-102 | No new episode |
| Same rule, different driver | QA-094 | Separate letters |
| Rule conflict | QA-075 | 409 naming existing rule |
| Missing Bangla template | QA-074 | Publish refused |
| Unknown placeholder | QA-079 | Validation fails, no letter |
| Script content in a template | QA-080 | Encoded, never executed |
| Missing value at render | QA-081 | Render fails, no letter |
| Dry run with a suppression | QA-111 | Reason and lift date shown |
| Dry run on a fixture | QA-112 | Same result as live |
| Cross-company id | QA-020, QA-023 | 404 |
| Foreign search | QA-121 | No result |
| Page size 101 or more | QA-122 | Capped at 100 |
| Bad body | QA-124 | 422 field map |
| Business conflict | QA-125 | 409 stable code |
| Missing record | QA-126 | 404 generic |
| Bangla name | QA-032, QA-033 | Round-trip and search |
| Weekend deadline | QA-098 | Next working day |
| Trip planned on Saturday | QA-101 | Allowed |
| Self-deactivation | QA-148 | 409 SELF_DEACTIVATION_FORBIDDEN |
| Last active company administrator | QA-149 | 409 LAST_COMPANY_ADMIN |
| Duplicate tenant code | QA-159 | 409 DUPLICATE_TENANT_CODE |
| Non-platform tenant caller | QA-160 | 403 |
| Future issue date at write | QA-162 | 422 |
| Future issue date at eligibility | QA-163 | Blocked |
| English template missing | QA-164 | Publish refused |

## 14. Regression gate

A release candidate passes when:

- Every checkpoint in sections 2 to 12 passes or has an approved inspection
  record.
- The edge-case register has no open row.
- Coverage floors are met.
- Lint is clean.
- No secret is in history.
- The OpenAPI file matches the routes.
- The ERD matches the migrations.
- The Playwright suite passes against a clean database.

## 15. Revision note

**2026-12-13.** Version 1.1 adds QA-147 to QA-164 for the sign-in screen contract, the two user-administration guards, tenant creation and listing, future issue date validation, English-template publish refusal, and the ten screen requirements. QA-017 now covers reactivation. Every story test appears in QA.

## 16. Approval

| Gate | Approver | Date |
|---|---|---|
| QA checkpoints | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Decision correction | Fuad Hasan, requested on his behalf | 2026-12-13 |

BMAD agent: Sofia


## Version 1.2 - Gap remediation checkpoints

| ID | Check | Requirement | Test | Layer |
|---|---|---|---|---|
| QA-165 | Evaluator runs twice in a day and issues one letter | FR-HR-15 | `RuleEvaluation_WhenWorkerRunsTwiceInADay_IssuesOneLetter` | API |
| QA-166 | Evaluator catches up over missed days once | FR-HR-15 | `RuleEvaluation_WhenWorkerMissesDays_CatchesUpOnce` | API |
| QA-167 | Warning episode is recorded and audited | FR-HR-16 | `Warning_WhenCreated_IsAudited` | API |
| QA-168 | Warning rule issues one letter per episode | FR-HR-16 | `Warning_WhenCreatedAndRuleRun_IssuesOneLetter` | API |
| QA-169 | Second warning run does not duplicate | FR-HR-16 | `Warning_WhenRunTwice_DoesNotDuplicate` | API |
| QA-170 | New version creates a draft n+1 | FR-HR-17 | `Rule_WhenNewVersionRequested_CreatesDraftNPlusOne` | API |
| QA-171 | Earlier version remains readable after publish | FR-HR-17 | `Rule_WhenNewVersionPublished_OldVersionRemainsReadable` | API |
| QA-172 | Console edits and revalidates a draft | FR-HR-18 | `Ui_Rules_EditsDraftAndRevalidates` | UI |
| QA-173 | Console runs a published rule | FR-HR-19 | `Ui_Rules_RunsPublishedRule` | UI |
| QA-174 | Print HTML contains subject and body | FR-HR-20 | `Letter_WhenPrintRequested_ReturnsHtml` | API |
| QA-175 | Letter shows sent after delivery | FR-HR-21 | `Outbox_WhenDeliverySucceeds_MarksLetterSent` | API |
| QA-176 | Letter shows dead_letter with error | FR-HR-21 | `Outbox_WhenDeliveryFails_MarksLetterDeadLetter` | API |
| QA-177 | One outbox row per recipient role | FR-HR-22 | `RuleRun_WhenMultipleRecipients_QueuesOneRowPerRole` | API |
| QA-178 | Disable reason stored and audited | FR-HR-23 | `Rule_WhenDisabledWithReason_StoresReason` | API |
| QA-179 | Future live range refused | FR-HR-24 | `RuleRun_WhenFutureRange_Returns422` | API |
| QA-180 | Console creates and approves templates | FR-HR-25 | `Ui_Templates_CreatesAndApproves` | UI |
| QA-181 | Dashboard lists expiring, pending and dead | FR-HR-26 | `Ui_Dashboard_ShowsExpiringPendingAndDeadLetters` | UI |
| QA-182 | Compose includes a mail sink | FR-HR-27 | `compose config` | Ops |
| QA-183 | Configured outbox attempts are used | FR-HR-28 | `Outbox_WhenMaxAttemptsConfigured_UsesIt` | API |
| QA-184 | Assignment after expiry refused, no row | FR-Q-01 | `Assignment_WhenPlannedStartAfterExpiry_IsRefused` | API |
| QA-185 | Unknown placeholder refuses with 409 | FR-Q-02 | `RuleRun_WhenTemplatePlaceholderUnknown_Returns409` | API |
| QA-186 | Audit joins the business transaction | FR-Q-03 | `Audit_WhenBusinessChangeFails_IsNotWritten` | API |
| QA-187 | Refusal replay returns the same body | FR-Q-04 | `TripStart_WhenRefusedAndRetried_ReturnsSameProblemBody` | API |
| QA-188 | RLS blocks a connection without context | FR-Q-05 | `Tenancy_WhenSessionContextMissing_ReturnsNoRows` | API |
| QA-189 | Console coverage at least 65 percent | FR-Q-06 | coverage report | Build |
| QA-190 | No angle-bracket placeholder in aidlc-docs | FR-Q-07 | docs audit | Build |

## Revision history

- **2026-12-14.** Version 1.2 adds QA-165 to QA-190.
