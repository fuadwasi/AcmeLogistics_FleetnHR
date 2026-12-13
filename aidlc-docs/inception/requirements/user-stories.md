# User Stories

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Document:** User Stories with Given/When/Then acceptance criteria
**Version:** 1.1
**Date:** 2026-12-13
**Status:** Approved for design
**Owner:** Fuad Hasan, learner

Every story is vertical: it delivers a visible behaviour, has a named test for
each acceptance criterion, and carries at least one refusal path. Test names use
the form `Method_WhenCondition_ExpectOutcome`.

## US-01 Sign in and lockout

**Epic:** EP-01 · **Persona:** Farhana, Company Administrator · **Priority:** Must
**Statement:** As a user, I want to sign in with my email and password so that I
can reach the work my role allows.
**Value:** A named, auditable session replaces shared logins.
**Tests:** `Auth_WhenValidCredentials_ReturnsTokens`, `Auth_WhenFiveFailures_LocksAndAudits`, `Auth_WhenLogout_RevokesRefreshToken`

**Acceptance criteria**

1. **Given** an active user with a valid password, **When** they sign in, **Then** the API returns a 15-minute access token and a rotating refresh token. (`Auth_WhenValidCredentials_ReturnsTokens`)
2. **Given** five consecutive wrong passwords for one account, **When** the fifth attempt fails, **Then** the account is locked for 15 minutes, the failure is audited, and the response does not reveal whether the email exists. (`Auth_WhenFiveFailures_LocksAndAudits`)
3. **Given** a valid session, **When** the user logs out, **Then** the refresh token is revoked and cannot be reused. (`Auth_WhenLogout_RevokesRefreshToken`)
4. **Given** a deactivated user, **When** they sign in, **Then** the API returns 401 with a generic message. (`Auth_WhenFiveFailures_LocksAndAudits`)

## US-02 User administration

**Epic:** EP-01 · **Persona:** Farhana, Company Administrator · **Priority:** Must
**Statement:** As a company administrator, I want to create, edit and deactivate
users in my company so that access follows employment.
**Value:** No shared logins; every action is attributable.
**Tests:** `Users_WhenCompanyAdminCreatesUser_Succeeds`, `Users_WhenDuplicateEmail_ReturnsConflict`, `Users_WhenDeactivated_KeepsHistoryAndBlocksLogin`, `Users_WhenOtherTenant_ReturnsNotFound`, `Users_WhenReactivated_SignsInAgain`

**Acceptance criteria**

1. **Given** a company administrator, **When** they create a user with a valid email and a fixed role in their company, **Then** the user is created and can sign in. (`Users_WhenCompanyAdminCreatesUser_Succeeds`)
2. **Given** an email already used in the company, **When** the administrator creates another user with it, **Then** the API returns 409 `DUPLICATE_EMAIL`. (`Users_WhenDuplicateEmail_ReturnsConflict`)
3. **Given** a user who leaves, **When** the administrator deactivates them, **Then** sign-in is blocked, history is preserved and the change is audited. (`Users_WhenDeactivated_KeepsHistoryAndBlocksLogin`)
4. **Given** a user id from another company, **When** the administrator edits it, **Then** the API returns 404. (`Users_WhenOtherTenant_ReturnsNotFound`)
5. **Given** a deactivated user, **When** the administrator reactivates them, **Then** sign-in is restored, history is preserved and the change is audited. (`Users_WhenReactivated_SignsInAgain`)

## US-03 Server-side roles and own-record scope

**Epic:** EP-01 · **Persona:** Karim, Driver · **Priority:** Must
**Statement:** As a driver, I want to see only my own trips and letters so that
another driver's work is not exposed to me.
**Value:** Object-level authorization protects personal data even when the
console hides a link.
**Tests:** `Auth_WhenTokenMissing_Returns401`, `Auth_WhenRoleNotPermitted_Returns403`, `Driver_WhenReadsAnotherDriversTrip_ReturnsNotFound`

**Acceptance criteria**

1. **Given** no access token, **When** any protected route is called, **Then** the API returns 401. (`Auth_WhenTokenMissing_Returns401`)
2. **Given** an authenticated driver, **When** they call a fleet-manager route, **Then** the API returns 403. (`Auth_WhenRoleNotPermitted_Returns403`)
3. **Given** a driver, **When** they request another driver's trip by id, **Then** the API returns 404 with a generic body. (`Driver_WhenReadsAnotherDriversTrip_ReturnsNotFound`)
4. **Given** the console has hidden a forbidden action, **When** the same call is made directly, **Then** the server still returns 403 or 404. (`Auth_WhenRoleNotPermitted_Returns403`)

## US-04 Tenant isolation

**Epic:** EP-02 · **Persona:** Arif, Platform Administrator · **Priority:** Must
**Statement:** As a client company, I want my records to be invisible to every
other company so that my commercial data cannot cross.
**Value:** The API enforces isolation, not the client.
**Tests:** `VehicleRead_WhenOtherTenant_ReturnsNotFound`, `VehicleWrite_WhenBodyNamesOtherTenant_IgnoresTenant`, `BackgroundEvaluation_WhenRun_ReadsOnlyOwningTenant`, `PlatformAdmin_WhenReadingWithoutSwitch_ReturnsNotFound`

**Acceptance criteria**

1. **Given** a vehicle in company B, **When** a user in company A requests it by id, **Then** the API returns 404. (`VehicleRead_WhenOtherTenant_ReturnsNotFound`)
2. **Given** a request body that names company B, **When** a user in company A creates a record, **Then** the company value is ignored and the row belongs to company A. (`VehicleWrite_WhenBodyNamesOtherTenant_IgnoresTenant`)
3. **Given** the background evaluator, **When** it runs for company A, **Then** it reads and writes only company A's rows. (`BackgroundEvaluation_WhenRun_ReadsOnlyOwningTenant`)
4. **Given** a platform administrator without an explicit switch, **When** they request company B's vehicle, **Then** the API returns 404. (`PlatformAdmin_WhenReadingWithoutSwitch_ReturnsNotFound`)

## US-05 Audit and explicit tenant switch

**Epic:** EP-02 · **Persona:** Arif, Platform Administrator · **Priority:** Must
**Statement:** As an administrator, I want every material change and every
tenant switch recorded so that I can reconstruct who did what.
**Value:** Audit is evidence, not a log file.
**Tests:** `Audit_WhenChangeCommitted_WritesAppendOnlyEntry`, `Audit_WhenUpdateOrDeleteAttempted_IsRejected`, `PlatformAdmin_WhenSwitchingTenant_IsAudited`, `Audit_WhenCompanyAdminQueries_SeesOwnCompanyOnly`

**Acceptance criteria**

1. **Given** a material change, **When** the transaction commits, **Then** an audit row exists with actor, company, entity, action, before, after, UTC instant and correlation id. (`Audit_WhenChangeCommitted_WritesAppendOnlyEntry`)
2. **Given** an audit row, **When** an update or delete is attempted through the application, **Then** it is rejected. (`Audit_WhenUpdateOrDeleteAttempted_IsRejected`)
3. **Given** a platform administrator, **When** they switch to company B, **Then** the switch is explicit and audited with the from-company and to-company. (`PlatformAdmin_WhenSwitchingTenant_IsAudited`)
4. **Given** a company administrator, **When** they query audit, **Then** they see only their own company. (`Audit_WhenCompanyAdminQueries_SeesOwnCompanyOnly`)

## US-06 Record and edit vehicles

**Epic:** EP-03 · **Persona:** Rahim, Fleet Manager · **Priority:** Must
**Statement:** As a fleet manager, I want to record and edit trucks so that the
fleet list matches the yard.
**Value:** A current fleet is the base for every eligibility decision.
**Tests:** `Vehicle_WhenCreated_IsScopedToCallerTenant`, `Vehicle_WhenRegistrationDuplicated_ReturnsConflict`, `List_WhenSortedAndFiltered_IsStable`

**Acceptance criteria**

1. **Given** a fleet manager, **When** they create a vehicle with a unique registration in their company, **Then** the vehicle is active and owned by their company. (`Vehicle_WhenCreated_IsScopedToCallerTenant`)
2. **Given** an existing registration in the company, **When** another vehicle uses it, **Then** the API returns 409 `DUPLICATE_REGISTRATION`. (`Vehicle_WhenRegistrationDuplicated_ReturnsConflict`)
3. **Given** a fleet list, **When** the user pages, sorts and filters by status, **Then** the result is stable and capped at 100 rows. (`List_WhenSortedAndFiltered_IsStable`)

## US-07 Record drivers with Bangla and English names

**Epic:** EP-03 · **Persona:** Rahim, Fleet Manager · **Priority:** Must
**Statement:** As a fleet manager, I want to record a driver's name in Bangla and
English and their preferred language so that letters and search are correct.
**Value:** A driver is addressed correctly in the language they read.
**Tests:** `Driver_WhenBanglaNameSaved_RoundTripsUtf8`, `Driver_WhenSearchByBanglaName_ReturnsMatch`, `Driver_WhenPreferredLanguageMissing_Returns422`, `Driver_WhenEmployeeCodeDuplicated_ReturnsConflict`

**Acceptance criteria**

1. **Given** a Bangla name, **When** the driver is saved and read back, **Then** the text is identical and valid UTF-8. (`Driver_WhenBanglaNameSaved_RoundTripsUtf8`)
2. **Given** a driver named in Bangla, **When** the user searches the Bangla text, **Then** the driver is returned. (`Driver_WhenSearchByBanglaName_ReturnsMatch`)
3. **Given** no preferred language, **When** the driver is saved, **Then** the API returns 422 naming `preferredLanguage`. (`Driver_WhenPreferredLanguageMissing_Returns422`)
4. **Given** an employee code already used in the company, **When** another driver uses it, **Then** the API returns 409. (`Driver_WhenEmployeeCodeDuplicated_ReturnsConflict`)

## US-08 Record and renew documents

**Epic:** EP-04 · **Persona:** Rahim, Fleet Manager · **Priority:** Must
**Statement:** As a fleet manager, I want to record a licence, registration or
insurance and see its Dhaka status so that I know what expires next.
**Value:** Renewal history and status make the expiry gate trustworthy.
**Tests:** `Document_WhenRecorded_BecomesActive`, `Document_WhenExpiryBeforeIssue_Returns422`, `Document_WhenRenewed_SupersedesAndKeepsHistory`, `DocumentStatus_WhenEvaluatedInDhaka_ReturnsStatus`, `Document_WhenExpiryMissing_Returns422`, `Document_WhenIssueDateFuture_Returns422`, `Eligibility_WhenExpiryFuture_IsValid`

**Acceptance criteria**

1. **Given** a driver or vehicle, **When** a document of the correct type is recorded with a valid issue and expiry, **Then** it becomes the one active document for that owner and type. (`Document_WhenRecorded_BecomesActive`)
2. **Given** an expiry before the issue date, **When** the document is saved, **Then** the API returns 422 and writes nothing. (`Document_WhenExpiryBeforeIssue_Returns422`)
3. **Given** an active document, **When** a renewal is recorded, **Then** the renewal becomes active and the earlier document remains readable as superseded. (`Document_WhenRenewed_SupersedesAndKeepsHistory`)
4. **Given** a requested instant, **When** status is computed, **Then** the result is valid, expiring within 30 days, expired or missing in Dhaka terms. (`DocumentStatus_WhenEvaluatedInDhaka_ReturnsStatus`)
5. **Given** a missing or unparseable expiry, **When** the document is saved, **Then** the API returns 422 with the field errors and writes nothing. (`Document_WhenExpiryMissing_Returns422`)
6. **Given** an issue date in the future, **When** the document is saved, **Then** the API returns 422 with the field errors and writes nothing. (`Document_WhenIssueDateFuture_Returns422`)
7. **Given** a future expiry that is after the issue date, **When** the document is saved and read, **Then** it is accepted and remains valid. (`Eligibility_WhenExpiryFuture_IsValid`)

## US-09 Assignment refused for an expired document

**Epic:** EP-05 · **Persona:** Rahim, Fleet Manager · **Priority:** Must
**Statement:** As a fleet manager, I want the API to refuse an assignment when a
licence, registration or insurance is expired so that no unsafe truck leaves.
**Value:** The graded item 01 is enforced before a trip exists.
**Tests:** `Eligibility_WhenLicenceExpired_ReturnsDocumentExpired`, `Eligibility_WhenRegistrationExpired_ReturnsDocumentExpired`, `Eligibility_WhenInsuranceExpired_ReturnsDocumentExpired`, `Assignment_WhenRefused_WritesNoAssignment`, `Assignment_WhenPlannedStartAfterExpiry_IsRefused`

**Acceptance criteria**

1. **Given** an expired driver licence, **When** an assignment is requested, **Then** the API returns 409 `DOCUMENT_EXPIRED` naming the licence, expiry and checked instant. (`Eligibility_WhenLicenceExpired_ReturnsDocumentExpired`)
2. **Given** an expired vehicle registration, **When** an assignment is requested, **Then** the API returns 409 `DOCUMENT_EXPIRED` naming the registration. (`Eligibility_WhenRegistrationExpired_ReturnsDocumentExpired`)
3. **Given** expired vehicle insurance, **When** an assignment is requested, **Then** the API returns 409 `DOCUMENT_EXPIRED` naming the insurance. (`Eligibility_WhenInsuranceExpired_ReturnsDocumentExpired`)
4. **Given** any refusal, **When** the response is returned, **Then** no assignment row is written. (`Assignment_WhenRefused_WritesNoAssignment`)
5. **Given** a planned start after the expiry instant, **When** the assignment is requested, **Then** it is refused even if the document was valid at request time earlier. (`Assignment_WhenPlannedStartAfterExpiry_IsRefused`)

## US-10 Expiry boundary and invalid dates

**Epic:** EP-04 · **Persona:** Rahim, Fleet Manager · **Priority:** Must
**Statement:** As a dispatcher, I want a document that expires today to remain
valid all day and a missing or invalid date to block so that the boundary is predictable.
**Value:** The Dhaka boundary is the difference between a safe trip and a
stranded truck.
**Tests:** `Eligibility_WhenDocumentExpiresTodayDhaka_IsValid`, `Eligibility_WhenDocumentExpiredAtMidnightDhaka_IsBlocked`, `Eligibility_WhenExpiryMissing_IsBlockedAsInvalid`, `Eligibility_WhenExpiryNotAfterIssue_IsBlockedAsInvalid`, `Eligibility_WhenIssueDateFuture_IsBlockedAsInvalid`, `Eligibility_WhenExpiryFuture_IsValid`, `Eligibility_WhenServerInUtc_EvaluatesInDhaka`

**Acceptance criteria**

1. **Given** a document expiring today in Dhaka, **When** eligibility is checked later that day, **Then** the document is valid. (`Eligibility_WhenDocumentExpiresTodayDhaka_IsValid`)
2. **Given** the same document, **When** eligibility is checked at 00:00 Dhaka on the next day, **Then** it is blocked. (`Eligibility_WhenDocumentExpiredAtMidnightDhaka_IsBlocked`)
3. **Given** a missing expiry, **When** eligibility is checked, **Then** it is blocked as invalid. (`Eligibility_WhenExpiryMissing_IsBlockedAsInvalid`)
4. **Given** the server clock is UTC, **When** eligibility is checked, **Then** the decision uses the Dhaka date. (`Eligibility_WhenServerInUtc_EvaluatesInDhaka`)
5. **Given** an expiry that is not after the issue date, **When** eligibility is checked, **Then** it is blocked as invalid. (`Eligibility_WhenExpiryNotAfterIssue_IsBlockedAsInvalid`)
6. **Given** a document with an expiry in the future, **When** eligibility is checked, **Then** it is valid. (`Eligibility_WhenExpiryFuture_IsValid`)
7. **Given** an issue date in the future, **When** eligibility is checked, **Then** it is blocked as invalid. (`Eligibility_WhenIssueDateFuture_IsBlockedAsInvalid`)

## US-11 Trip start re-checks eligibility

**Epic:** EP-05 · **Persona:** Karim, Driver · **Priority:** Must
**Statement:** As a driver, I want the start to re-check my documents so that a
document that expired after assignment still stops the trip.
**Value:** The gate exists twice because a document can expire between planning
and departure.
**Tests:** `TripStart_WhenDocumentExpiredAfterAssignment_IsRefused`, `TripStart_WhenRefused_LeavesTripPlanned`, `TripStart_WhenEligible_StartsAndStoresSnapshot`

**Acceptance criteria**

1. **Given** an assigned trip, **When** a document expires before start, **Then** the start returns 409 `DOCUMENT_EXPIRED` naming the document. (`TripStart_WhenDocumentExpiredAfterAssignment_IsRefused`)
2. **Given** a refused start, **When** the trip is read, **Then** it is still planned or assigned and no start instant is recorded. (`TripStart_WhenRefused_LeavesTripPlanned`)
3. **Given** all documents are valid, **When** the driver starts, **Then** the trip becomes in progress, the start instant is stored in UTC and the eligibility snapshot is stored. (`TripStart_WhenEligible_StartsAndStoresSnapshot`)

## US-12 One-call driver day

**Epic:** EP-06 · **Persona:** Karim, Driver · **Priority:** Must
**Statement:** As a driver, I want one call to return today's assignment, truck,
documents and warnings so that I do not need several screens on a weak signal.
**Value:** One call per screen is a product principle.
**Tests:** `MobileDay_WhenCalled_ReturnsOneScreenPayload`, `MobileDay_WhenCalled_ReturnsDhakaBusinessDate`, `MobileDay_WhenOtherDriver_ReturnsNotFound`

**Acceptance criteria**

1. **Given** an authenticated driver, **When** they call `/api/mobile/v1/me/day`, **Then** the response contains profile, assignment, trip, vehicle, document status and warnings. (`MobileDay_WhenCalled_ReturnsOneScreenPayload`)
2. **Given** any instant, **When** the day payload is built, **Then** the business date is the Dhaka date. (`MobileDay_WhenCalled_ReturnsDhakaBusinessDate`)
3. **Given** a driver, **When** they request another driver's day, **Then** the API returns 404. (`MobileDay_WhenOtherDriver_ReturnsNotFound`)

## US-13 A retry never doubles a trip

**Epic:** EP-06 · **Persona:** Karim, Driver · **Priority:** Must
**Statement:** As a driver, I want a retried start to return the first result so
that one trip is recorded.
**Value:** The graded item 02 is the difference between a correct ledger and a
disputed invoice.
**Tests:** `TripStart_WhenSameKeyRepeated_ReturnsOriginalResponse`, `TripStart_WhenTenRetries_ProducesOneTransition`

**Acceptance criteria**

1. **Given** a start request with a key, **When** the same key and body are sent again, **Then** the API returns the stored status and body. (`TripStart_WhenSameKeyRepeated_ReturnsOriginalResponse`)
2. **Given** ten identical starts with one key, **When** all complete, **Then** exactly one trip transition exists and all ten responses are identical. (`TripStart_WhenTenRetries_ProducesOneTransition`)
3. **Given** a retry after a dropped response, **When** the client resends, **Then** the client receives the original result, not a new one. (`TripStart_WhenSameKeyRepeated_ReturnsOriginalResponse`)

## US-14 Idempotency conflict and missing key

**Epic:** EP-06 · **Persona:** Karim, Driver · **Priority:** Must
**Statement:** As a driver, I want a reused key with different content refused so
that an accidental overwrite cannot change a trip.
**Value:** Replay and conflict are two sides of the same guarantee.
**Tests:** `TripStart_WhenSameKeyDifferentBody_ReturnsConflict`, `TripStart_WhenKeyMissing_ReturnsBadRequest`

**Acceptance criteria**

1. **Given** a key used with one body, **When** the same key is sent with a different body, **Then** the API returns 409 `IDEMPOTENCY_CONFLICT` and changes nothing. (`TripStart_WhenSameKeyDifferentBody_ReturnsConflict`)
2. **Given** a mobile write without `Idempotency-Key`, **When** it is sent, **Then** the API returns 400 naming the header. (`TripStart_WhenKeyMissing_ReturnsBadRequest`)
3. **Given** a conflict, **When** the trip is read, **Then** its state and instants are unchanged. (`TripStart_WhenSameKeyDifferentBody_ReturnsConflict`)

## US-15 Completion and versioning

**Epic:** EP-06 · **Persona:** Karim, Driver · **Priority:** Must
**Statement:** As a driver, I want a repeated completion to leave the first
completion instant alone, and an old app version to fail clearly.
**Value:** A stable completion time protects payroll and client billing.
**Tests:** `TripComplete_WhenRepeated_DoesNotChangeCompletionInstant`, `Mobile_WhenUnknownVersion_ReturnsNotFound`, `TripComplete_WhenOtherDriver_ReturnsNotFound`

**Acceptance criteria**

1. **Given** a completed trip, **When** completion is repeated with the same key and body, **Then** the recorded completion instant does not change. (`TripComplete_WhenRepeated_DoesNotChangeCompletionInstant`)
2. **Given** an unknown mobile version, **When** a request is sent to it, **Then** the API returns 404 and does not fall back to v1. (`Mobile_WhenUnknownVersion_ReturnsNotFound`)
3. **Given** another driver's trip, **When** completion is attempted, **Then** the API returns 404. (`TripComplete_WhenOtherDriver_ReturnsNotFound`)

## US-16 Author and validate a rule

**Epic:** EP-07 · **Persona:** Nusrat, HR Officer · **Priority:** Must
**Statement:** As an HR officer, I want to draft a rule and see every validation
error at once so that I can fix it in one pass.
**Value:** Rule authoring without a release is the core of graded item 04.
**Tests:** `Rule_WhenDraftValid_IsSaved`, `Rule_WhenDraftInvalid_ReturnsAllErrorsAtOnce`, `Rule_WhenOffsetOrCoolDownOutOfRange_Returns422`, `Rule_WhenRecipientRoleUnknown_Returns422`

**Acceptance criteria**

1. **Given** a complete draft with a valid event, document type, offset, template, cool-down, recipients and a fixed driver-preferred language policy, **When** it is saved, **Then** a draft rule exists. (`Rule_WhenDraftValid_IsSaved`)
2. **Given** a draft with several errors, **When** validation runs, **Then** every error is returned in one response. (`Rule_WhenDraftInvalid_ReturnsAllErrorsAtOnce`)
3. **Given** an offset outside 0 to 180 or a cool-down outside 1 to 365, **When** validation runs, **Then** the field is named in a 422. (`Rule_WhenOffsetOrCoolDownOutOfRange_Returns422`)
4. **Given** an unknown recipient role, **When** validation runs, **Then** the field is named in a 422. (`Rule_WhenRecipientRoleUnknown_Returns422`)
5. **Given** a draft missing the English template or the Bangla template, **When** validation runs, **Then** every missing language is named and the rule cannot publish. (`Rule_WhenDraftInvalid_ReturnsAllErrorsAtOnce`)
6. **Given** a warning rule, **When** the draft is saved, **Then** the document type is None and the conflict key has no null. (`Rule_WhenDraftValid_IsSaved`)

## US-17 Publish, conflict and versioning

**Epic:** EP-07 · **Persona:** Nusrat, HR Officer · **Priority:** Must
**Statement:** As an HR officer, I want to publish an immutable rule and be
stopped from publishing a clashing one so that no letter is sent twice.
**Value:** The conflict key and versioning are the duplicate defence.
**Tests:** `RulePublish_WhenBanglaTemplateMissing_IsRefused`, `RulePublish_WhenEnglishTemplateMissing_IsRefused`, `RulePublish_WhenConflictKeyExists_ReturnsConflict`, `Rule_WhenPublished_IsImmutableAndNewVersionIncrements`, `Rule_WhenDisabled_StopsEvaluationAndAudits`, `RulePublish_WhenTemplateUnapprovedBetweenSaveAndPublish_IsRefused`

**Acceptance criteria**

1. **Given** a rule that requires Bangla and has a missing Bangla template, **When** publish is attempted, **Then** it is refused and names the language. (`RulePublish_WhenBanglaTemplateMissing_IsRefused`)
2. **Given** a published rule with the same company, event, document type, template code and language, **When** another rule publishes, **Then** the API returns 409 `RULE_CONFLICT` and names the existing rule. (`RulePublish_WhenConflictKeyExists_ReturnsConflict`)
3. **Given** a published rule, **When** an edit is attempted, **Then** it is refused; a change creates version n+1 and the earlier version stays readable. (`Rule_WhenPublished_IsImmutableAndNewVersionIncrements`)
4. **Given** a published rule, **When** it is disabled with a reason, **Then** future evaluation stops and the disable is audited. (`Rule_WhenDisabled_StopsEvaluationAndAudits`)
5. **Given** a template unapproved between save and publish, **When** publish re-validates, **Then** it is refused. (`RulePublish_WhenTemplateUnapprovedBetweenSaveAndPublish_IsRefused`)
6. **Given** a rule missing the English template, **When** publish is attempted, **Then** it is refused and names the missing language. (`RulePublish_WhenEnglishTemplateMissing_IsRefused`)
7. **Given** a published rule, **When** another rule tries to publish with the same event, document type, template code and either language key, **Then** the API returns 409 `RULE_CONFLICT` because both the English and the Bangla key are reserved. (`RulePublish_WhenConflictKeyExists_ReturnsConflict`)
8. **Given** a warning rule, **When** it publishes, **Then** its document type is None and its conflict key contains no null. (`RulePublish_WhenConflictKeyExists_ReturnsConflict`)

## US-18 Bilingual, safe templates

**Epic:** EP-07 · **Persona:** Nusrat, HR Officer · **Priority:** Must
**Statement:** As an HR officer, I want English and Bangla templates with the same
placeholders, rendered as text, so that a letter is correct in either language.
**Value:** Graded item 06 is a safety property, not a formatting preference.
**Tests:** `TemplateRender_WhenPlaceholderUnknown_FailsWithoutLetter`, `TemplateRender_WhenScriptContent_IsEncodedNotExecuted`, `TemplateRender_WhenValueMissing_FailsWithoutLetter`, `TemplateRender_WhenEnglishAndBangla_RendersBoth`

**Acceptance criteria**

1. **Given** a template with an unknown placeholder, **When** it is validated or rendered, **Then** validation fails and names the placeholder, and no letter is written. (`TemplateRender_WhenPlaceholderUnknown_FailsWithoutLetter`)
2. **Given** a template containing a script element, **When** it is stored and rendered, **Then** the text is preserved as text and encoded in the HTML view; nothing executes. (`TemplateRender_WhenScriptContent_IsEncodedNotExecuted`)
3. **Given** a required value missing at render, **When** rendering runs, **Then** the render fails and no letter is written. (`TemplateRender_WhenValueMissing_FailsWithoutLetter`)
4. **Given** English and Bangla templates with the same placeholders, **When** both render, **Then** both are complete and the Bangla text is unchanged. (`TemplateRender_WhenEnglishAndBangla_RendersBoth`)

## US-19 One letter per cool-down and a new episode on renewal

**Epic:** EP-07 · **Persona:** Nusrat, HR Officer · **Priority:** Must
**Statement:** As an HR officer, I want one letter per episode and a fresh letter
when a document is renewed so that drivers are warned once, not repeatedly.
**Value:** The cool-down and the subject reference are the duplicate guards.
**Tests:** `RuleEvaluation_WhenLetterInsideCoolDown_IsSuppressed`, `RuleEvaluation_WhenSubjectReferenceChanges_SendsNewLetterInsideCoolDown`, `RuleEvaluation_WhenDifferentDriver_SendsSeparateLetters`, `RuleEvaluation_WhenEvaluatedTenTimesOnFireDate_CreatesOneLetter`, `RuleEvaluation_WhenDocumentRerecordedWithSameBusinessKey_DoesNotCreateNewEpisode`

**Acceptance criteria**

1. **Given** a letter already issued for an episode, **When** the rule fires again inside the cool-down, **Then** the second letter is suppressed with a reason and a lift date. (`RuleEvaluation_WhenLetterInsideCoolDown_IsSuppressed`)
2. **Given** a renewed document with a new subject reference, **When** the rule fires inside the old cool-down, **Then** a new letter is allowed. (`RuleEvaluation_WhenSubjectReferenceChanges_SendsNewLetterInsideCoolDown`)
3. **Given** two drivers with the same rule and document type, **When** the rule fires, **Then** each receives a separate letter. (`RuleEvaluation_WhenDifferentDriver_SendsSeparateLetters`)
4. **Given** ten evaluations on the same fire date, **When** all complete, **Then** exactly one letter exists for the episode. (`RuleEvaluation_WhenEvaluatedTenTimesOnFireDate_CreatesOneLetter`)
5. **Given** the same document re-recorded with the same type, number and issue date, **When** the rule evaluates, **Then** no new episode is created and the existing letter or cool-down guard applies. (`RuleEvaluation_WhenDocumentRerecordedWithSameBusinessKey_DoesNotCreateNewEpisode`)
6. **Given** an expiry letter, **When** its subject reference is formed, **Then** it is `DocumentType:DocumentNumber:IssueDate`, not a database row id, so a corrected re-record keeps the reference and a renewal creates a new one. (`RuleEvaluation_WhenDocumentRerecordedWithSameBusinessKey_DoesNotCreateNewEpisode`)
7. **Given** the same driver, letter event and subject reference under a republished rule version, **When** the rule evaluates inside the cool-down, **Then** the letter is suppressed because the cool-down key spans rule versions. (`RuleEvaluation_WhenLetterInsideCoolDown_IsSuppressed`)

## US-20 Outbox retry, dead-letter and resend

**Epic:** EP-07 · **Persona:** Nusrat, HR Officer · **Priority:** Must
**Statement:** As an HR officer, I want a failed letter email retried and then
shown as a dead letter so that no letter is silently lost.
**Value:** Delivery evidence is part of graded item 04.
**Tests:** `Letter_WhenIssued_StoresRenderedBodyBeforeSend`, `Outbox_WhenDeliveryFails_RetriesThenDeadLetters`, `Outbox_WhenDeadLettered_IsVisibleAndResendable`, `Letter_WhenTemplateChangesAfterIssue_KeepsOriginalBody`

**Acceptance criteria**

1. **Given** a rule fires, **When** the letter is issued, **Then** the rendered subject and body are stored before any send attempt. (`Letter_WhenIssued_StoresRenderedBodyBeforeSend`)
2. **Given** a failing mail adapter, **When** delivery fails, **Then** the message retries with backoff and reaches dead-letter after the maximum. (`Outbox_WhenDeliveryFails_RetriesThenDeadLetters`)
3. **Given** a dead letter, **When** HR reads it, **Then** the last error is visible and a resend can be requested. (`Outbox_WhenDeadLettered_IsVisibleAndResendable`)
4. **Given** a template changed after issue, **When** the letter is read, **Then** its stored body is unchanged. (`Letter_WhenTemplateChangesAfterIssue_KeepsOriginalBody`)

## US-21 Exact fire date, catch-up and weekend

**Epic:** EP-07 · **Persona:** Nusrat, HR Officer · **Priority:** Must
**Statement:** As an HR officer, I want a predictable fire date, a single
catch-up and a working-day shift so that letters are timely and not duplicated.
**Value:** Exact dates make the dry run readable and the live run safe.
**Tests:** `RuleEvaluation_WhenFireDateReached_SendsOneLetter`, `RuleEvaluation_WhenJobMissesFireDate_SendsOnceOnNextRun`, `RuleEvaluation_WhenFireDateFallsOnWeekend_SendsNextWorkingDay`, `RuleEvaluation_WhenEvaluatedTenTimesOnFireDate_CreatesOneLetter`

**Acceptance criteria**

1. **Given** a rule with a fire date that has arrived and no prior letter, **When** evaluation runs, **Then** one letter is created. (`RuleEvaluation_WhenFireDateReached_SendsOneLetter`)
2. **Given** the job missed the fire date, **When** it runs the next day, **Then** it sends once and does not burst. (`RuleEvaluation_WhenJobMissesFireDate_SendsOnceOnNextRun`)
3. **Given** a fire date on Friday or Saturday, **When** evaluation runs, **Then** dispatch moves to the next working day, Sunday. (`RuleEvaluation_WhenFireDateFallsOnWeekend_SendsNextWorkingDay`)
4. **Given** ten evaluations on the fire date, **When** all complete, **Then** one letter exists. (`RuleEvaluation_WhenEvaluatedTenTimesOnFireDate_CreatesOneLetter`)
5. **Given** a Saturday, **When** a fleet manager plans a trip, **Then** the trip is allowed; the weekend only moves working-day deadlines and letter dispatch, not the right to drive. (`Trip_WhenPlannedOnWeekend_IsAllowed`)

## US-22 Dry run sends nothing

**Epic:** EP-08 · **Persona:** Nusrat, HR Officer · **Priority:** Must
**Statement:** As an HR officer, I want a dry run that shows what would happen
without sending or writing anything so that I can approve a rule safely.
**Value:** Graded item 05 is trust in the preview.
**Tests:** `DryRun_WhenRun_WritesNoLetterOutboxOrAttempt`, `DryRun_WhenSuppressed_ShowsReasonAndLiftDate`, `DryRun_WhenComparedToLive_Agrees`, `DryRun_WhenRun_ReturnsPlainLanguageCounts`

**Acceptance criteria**

1. **Given** a published rule and a date range, **When** the dry run is called, **Then** it returns candidates and writes no letter, outbox, suppression or delivery-attempt row and sends no email. (`DryRun_WhenRun_WritesNoLetterOutboxOrAttempt`)
2. **Given** a suppressed candidate, **When** it is returned, **Then** the reason and lift date are visible. (`DryRun_WhenSuppressed_ShowsReasonAndLiftDate`)
3. **Given** the same fixture, **When** the dry run and a live evaluation run, **Then** they agree on would-send and suppressed. (`DryRun_WhenComparedToLive_Agrees`)
4. **Given** a completed dry run, **When** the summary is read, **Then** the counts of would-send, suppressed and skipped are in plain language. (`DryRun_WhenRun_ReturnsPlainLanguageCounts`)

## US-23 Bangla and English search, paging

**Epic:** EP-08 · **Persona:** Nusrat, HR Officer · **Priority:** Must
**Statement:** As an HR officer, I want to find a driver by Bangla or English
name and page through results so that a large fleet stays usable.
**Value:** Bilingual search and capped pages are assessment hard constraints.
**Tests:** `Search_WhenBanglaOrEnglish_ReturnsMatches`, `Search_WhenOtherTenant_ReturnsNoMatches`, `List_WhenPageSizeAbove100_IsCapped`, `List_WhenSortedAndFiltered_IsStable`

**Acceptance criteria**

1. **Given** a driver with Bangla and English names, **When** the user searches either script, **Then** the driver is returned. (`Search_WhenBanglaOrEnglish_ReturnsMatches`)
2. **Given** a search in company A, **When** a matching record exists only in company B, **Then** it is not returned. (`Search_WhenOtherTenant_ReturnsNoMatches`)
3. **Given** `pageSize` above 100, **When** the list is requested, **Then** the page is capped at 100. (`List_WhenPageSizeAbove100_IsCapped`)
4. **Given** a sort and filter, **When** the list is paged, **Then** the order is stable. (`List_WhenSortedAndFiltered_IsStable`)

## US-24 Error contract, time and OpenAPI

**Epic:** EP-08 · **Persona:** Arif, Platform Administrator · **Priority:** Must
**Statement:** As an API consumer, I want stable errors, UTC storage with Dhaka
display and a committed contract so that a phone can show errors as they are.
**Value:** The API is the product.
**Tests:** `Error_WhenValidationFails_Returns422NamingFields`, `Error_WhenConflict_Returns409StableCode`, `Error_WhenNotFound_Returns404WithoutLeak`, `OpenApi_WhenComparedToRoutes_MatchesEveryEndpoint`, `Time_WhenStored_IsUtcAndReturnedWithDhakaDisplay`

**Acceptance criteria**

1. **Given** an invalid body, **When** the request is rejected, **Then** the API returns 422 with a field map and no stack trace. (`Error_WhenValidationFails_Returns422NamingFields`)
2. **Given** a business conflict, **When** it is returned, **Then** the problem body has a stable `code` and a correlation id. (`Error_WhenConflict_Returns409StableCode`)
3. **Given** a foreign or missing record, **When** it is requested, **Then** the API returns 404 without confirming existence. (`Error_WhenNotFound_Returns404WithoutLeak`)
4. **Given** the committed OpenAPI file, **When** it is compared with the routes, **Then** every endpoint and example is present. (`OpenApi_WhenComparedToRoutes_MatchesEveryEndpoint`)
5. **Given** a stored instant, **When** it is returned, **Then** it is ISO 8601 UTC with a Dhaka display value. (`Time_WhenStored_IsUtcAndReturnedWithDhakaDisplay`)

## US-25 Console and Playwright flows

**Epic:** EP-08 · **Persona:** Rahim, Fleet Manager · **Priority:** Must
**Statement:** As a fleet manager, I want to sign in, manage users, see a refusal
and run a dry run in the console so that I can operate without a terminal.
**Value:** The console proves the API is usable by a person.
**Tests:** `Ui_SignIn_ShowsRoleHome`, `Ui_UserCrud_CreatesEditsDeactivates`, `Ui_Assignment_ShowsRefusalInline`, `Ui_DryRun_ShowsWouldSendAndSuppressed`, `Ui_BanglaText_RendersWithoutTransliteration`

**Acceptance criteria**

1. **Given** valid credentials, **When** the user signs in, **Then** the console opens the role home and the menu shows only allowed actions. (`Ui_SignIn_ShowsRoleHome`)
2. **Given** a company administrator, **When** they create, edit and deactivate a user, **Then** the list reflects each change. (`Ui_UserCrud_CreatesEditsDeactivates`)
3. **Given** an expired document, **When** the fleet manager submits dispatch, **Then** the refusal appears inline with the document, expiry and checked time. (`Ui_Assignment_ShowsRefusalInline`)
4. **Given** a published rule, **When** HR runs a dry run, **Then** the screen shows would-send, suppressed and counts. (`Ui_DryRun_ShowsWouldSendAndSuppressed`)
5. **Given** Bangla data, **When** it is displayed, **Then** it renders as Bangla without transliteration. (`Ui_BanglaText_RendersWithoutTransliteration`)

## US-26 One-command build, seed and tests

**Epic:** EP-08 · **Persona:** Arif, Platform Administrator · **Priority:** Must
**Statement:** As an assessor, I want a clean clone to start and test with one
command so that I can verify the submission quickly.
**Value:** Reproducibility is part of the grade.
**Tests:** `Build_WhenCleanClone_RunsWithOneCommand`, `Seed_WhenDatabaseEmpty_IsIdempotent`, `Test_WhenMakeTest_RunsAllSuitesAndCoverage`, `Lint_WhenRun_ReportsNothing`, `SecretScan_WhenHistoryScanned_FindsNoSecret`

**Acceptance criteria**

1. **Given** a clean clone, **When** the documented install and run commands are used, **Then** SQL Server and the API start and health responds. (`Build_WhenCleanClone_RunsWithOneCommand`)
2. **Given** an empty database, **When** the seed runs twice, **Then** the result is identical and no duplicates exist. (`Seed_WhenDatabaseEmpty_IsIdempotent`)
3. **Given** the repository, **When** `make test` runs, **Then** unit, API and Playwright suites run and coverage is written. (`Test_WhenMakeTest_RunsAllSuitesAndCoverage`)
4. **Given** the repository, **When** the linters run, **Then** there are zero findings. (`Lint_WhenRun_ReportsNothing`)
5. **Given** the git history, **When** the secret scan runs, **Then** no password, key or token is found. (`SecretScan_WhenHistoryScanned_FindsNoSecret`)

## US-27 Sign-in screen contract

**Epic:** EP-01 · **Persona:** Farhana, Company Administrator · **Priority:** Must
**Statement:** As a staff user, I want the sign-in screen to show a lockout or a
deactivated account clearly and open the right home so that I can reach my work
without guessing.
**Value:** The first screen proves the API's access decisions in plain language.
**Tests:** `Ui_SignIn_WhenLockedOut_ShowsLockoutMessage`, `Ui_SignIn_WhenDeactivated_ShowsMessage`, `Ui_SignIn_ShowsRoleHome`

**Acceptance criteria**

1. **Given** five failed sign-ins, **When** the sign-in screen shows the result, **Then** it shows the 15-minute lockout with the remaining time and does not reveal whether the email exists. (`Ui_SignIn_WhenLockedOut_ShowsLockoutMessage`)
2. **Given** a deactivated account, **When** the user tries to sign in, **Then** the screen says the account is deactivated and offers no password retry loop. (`Ui_SignIn_WhenDeactivated_ShowsMessage`)
3. **Given** valid credentials, **When** sign-in succeeds, **Then** the tokens are held in memory, the role home opens and the menu shows only allowed actions. (`Ui_SignIn_ShowsRoleHome`)

## US-28 No self-deactivation

**Epic:** EP-01 · **Persona:** Farhana, Company Administrator · **Priority:** Must
**Statement:** As a company administrator, I want the system to stop me
deactivating my own account so that I cannot lock myself out.
**Value:** One guard against a one-click self-lockout.
**Tests:** `Users_WhenDeactivatingSelf_IsRejected`

**Acceptance criteria**

1. **Given** an active user, **When** they try to deactivate their own account, **Then** the API returns 409 `SELF_DEACTIVATION_FORBIDDEN` and changes nothing. (`Users_WhenDeactivatingSelf_IsRejected`)
2. **Given** the same attempt, **When** the user list is read, **Then** the account is still active and can still sign in. (`Users_WhenDeactivatingSelf_IsRejected`)
3. **Given** a platform administrator inside a switched tenant, **When** they try to deactivate their own account there, **Then** the same 409 refusal applies. (`Users_WhenDeactivatingSelf_IsRejected`)

## US-29 Last active company administrator

**Epic:** EP-01 · **Persona:** Farhana, Company Administrator · **Priority:** Must
**Statement:** As a company administrator, I want the company to keep at least one
active company administrator so that administration never disappears.
**Value:** The last administrator is the company's way back in.
**Tests:** `Users_WhenDeactivatingLastCompanyAdmin_IsRejected`, `Users_WhenDeactivated_KeepsHistoryAndBlocksLogin`

**Acceptance criteria**

1. **Given** one active company administrator, **When** their deactivation is attempted, **Then** the API returns 409 `LAST_COMPANY_ADMIN` and changes nothing. (`Users_WhenDeactivatingLastCompanyAdmin_IsRejected`)
2. **Given** one active company administrator, **When** their role is changed away from company administrator, **Then** the API returns 409 and changes nothing. (`Users_WhenDeactivatingLastCompanyAdmin_IsRejected`)
3. **Given** two active company administrators, **When** one is deactivated, **Then** it succeeds, one active administrator remains and the change is audited. (`Users_WhenDeactivated_KeepsHistoryAndBlocksLogin`)

## US-30 Tenant creation and listing

**Epic:** EP-02 · **Persona:** Arif, Platform Administrator · **Priority:** Must
**Statement:** As a platform administrator, I want to create and list client
companies through the API so that I can onboard a company without a console screen.
**Value:** Tenancy starts with a named, audited company, not a database edit.
**Tests:** `Tenants_WhenPlatformAdminCreatesCompany_Succeeds`, `Tenants_WhenDuplicateCode_ReturnsConflict`, `Tenants_WhenNonPlatformCaller_ReturnsForbidden`

**Acceptance criteria**

1. **Given** a platform administrator, **When** they create a company with a unique code, **Then** the API returns 201, the company exists and the creation is audited. (`Tenants_WhenPlatformAdminCreatesCompany_Succeeds`)
2. **Given** an existing company code, **When** another company uses it, **Then** the API returns 409 `DUPLICATE_TENANT_CODE` and writes nothing. (`Tenants_WhenDuplicateCode_ReturnsConflict`)
3. **Given** a company administrator or any non-platform caller, **When** they call create or list, **Then** the API returns 403. (`Tenants_WhenNonPlatformCaller_ReturnsForbidden`)
4. **Given** a platform administrator, **When** they list companies, **Then** the paged result contains every company and the call is audited. (`Tenants_WhenPlatformAdminCreatesCompany_Succeeds`)

## US-31 Users screen

**Epic:** EP-08 · **Persona:** Farhana, Company Administrator · **Priority:** Must
**Statement:** As a company administrator, I want the Users screen to list, create,
edit, deactivate and reactivate users and show the guard refusals inline so that
access follows employment.
**Value:** The console makes user administration usable without a terminal.
**Tests:** `Ui_Users_CreatesEditsDeactivatesReactivates`, `Users_WhenDeactivatingSelf_IsRejected`, `Users_WhenDeactivatingLastCompanyAdmin_IsRejected`

**Acceptance criteria**

1. **Given** the Users screen, **When** the administrator lists and filters, **Then** every user in the company appears with role and active state. (`Ui_Users_CreatesEditsDeactivatesReactivates`)
2. **Given** a new or returning user, **When** the administrator creates, edits the role, deactivates or reactivates, **Then** the list reflects each change and sign-in follows. (`Ui_Users_CreatesEditsDeactivatesReactivates`)
3. **Given** an attempt to deactivate the signed-in account, **When** it is submitted, **Then** the `SELF_DEACTIVATION_FORBIDDEN` refusal appears inline and the row is unchanged. (`Users_WhenDeactivatingSelf_IsRejected`)
4. **Given** an attempt to deactivate the last active company administrator, **When** it is submitted, **Then** the `LAST_COMPANY_ADMIN` refusal appears inline and the row is unchanged. (`Users_WhenDeactivatingLastCompanyAdmin_IsRejected`)

## US-32 Fleet screens

**Epic:** EP-08 · **Persona:** Rahim, Fleet Manager · **Priority:** Must
**Statement:** As a fleet manager, I want the Vehicles, Drivers and Documents
screens to show status and reject a bad date so that I can keep the fleet current.
**Value:** The fleet screens put the document decision in front of the person who can fix it.
**Tests:** `Ui_Vehicles_ShowsDocumentStatus`, `Ui_Drivers_ShowsLicenceStatusAndLanguage`, `Ui_Documents_RecordsAndShowsSuperseded`

**Acceptance criteria**

1. **Given** the Vehicles screen, **When** the fleet manager opens a vehicle, **Then** the registration and insurance status is visible and an expiring vehicle is obvious before dispatch. (`Ui_Vehicles_ShowsDocumentStatus`)
2. **Given** the Drivers screen, **When** the fleet manager opens a driver, **Then** the Bangla and English names, licence status and preferred language are visible. (`Ui_Drivers_ShowsLicenceStatusAndLanguage`)
3. **Given** the Documents screen, **When** a licence, registration or insurance is recorded or renewed, **Then** the active and superseded documents are visible. (`Ui_Documents_RecordsAndShowsSuperseded`)
4. **Given** an invalid date, **When** the document is submitted, **Then** the screen shows the 422 field map and no document is added. (`Ui_Documents_RecordsAndShowsSuperseded`)

## US-33 Dispatch and rules screens

**Epic:** EP-08 · **Persona:** Rahim, Fleet Manager · **Priority:** Must
**Statement:** As a fleet manager, I want the Dispatch screen to show the refusal
inline, and my HR colleague needs the Rules screen to validate, publish and
disable, so that both decisions are visible without a terminal.
**Value:** Rahim and Nusrat can act on the API's decisions in the console.
**Tests:** `Ui_Assignment_ShowsRefusalInline`, `Ui_Rules_ValidatesPublishesAndDisables`

**Acceptance criteria**

1. **Given** an expired or invalid document, **When** the fleet manager submits dispatch, **Then** the 409 refusal appears inline with the document, its expiry where one exists and the checked time. (`Ui_Assignment_ShowsRefusalInline`)
2. **Given** valid documents, **When** the fleet manager submits dispatch, **Then** the assignment is created and its eligibility snapshot is visible. (`Ui_Assignment_ShowsRefusalInline`)
3. **Given** a draft rule, **When** Nusrat the HR officer validates and publishes, **Then** every error is shown, the publish succeeds and the version history is visible. (`Ui_Rules_ValidatesPublishesAndDisables`)
4. **Given** a conflicting rule or a missing language, **When** Nusrat publishes, **Then** the refusal appears inline and no version is created. (`Ui_Rules_ValidatesPublishesAndDisables`)

## US-34 Dry run, letters and dashboard screens

**Epic:** EP-08 · **Persona:** Nusrat, HR Officer · **Priority:** Must
**Statement:** As an HR officer, I want the Dry run, Letters and Dashboard screens
to show would-send, delivery history and dead letters so that I can act without a
terminal; my fleet-manager colleague reads the same dashboard.
**Value:** The console proves the preview, the letter and the exception are usable by a person.
**Tests:** `Ui_DryRun_ShowsWouldSendAndSuppressed`, `Ui_Letters_ShowsBodyAndResends`, `Ui_Dashboard_ShowsExpiringPendingAndDeadLetters`

**Acceptance criteria**

1. **Given** a published rule and a date range, **When** HR runs the dry run, **Then** the screen shows would-send, suppressed and skipped with counts. (`Ui_DryRun_ShowsWouldSendAndSuppressed`)
2. **Given** a suppressed candidate, **When** it is shown, **Then** its reason and lift date are visible and nothing was sent. (`Ui_DryRun_ShowsWouldSendAndSuppressed`)
3. **Given** a dead letter, **When** HR opens Letters, **Then** the rendered body, delivery attempts, last error and resend action are visible. (`Ui_Letters_ShowsBodyAndResends`)
4. **Given** the Dashboard, **When** Rahim the fleet manager opens it, **Then** expiring documents, pending letters and dead letters are visible as simple counts. (`Ui_Dashboard_ShowsExpiringPendingAndDeadLetters`)

## Story map by epic

| Epic | Stories | Count |
|---|---|---|
| EP-01 Identity and users | US-01, US-02, US-03, US-27, US-28, US-29 | 6 |
| EP-02 Tenancy and audit | US-04, US-05, US-30 | 3 |
| EP-03 Fleet data | US-06, US-07 | 2 |
| EP-04 Document eligibility | US-08, US-10 | 2 |
| EP-05 Assignment gate and dispatch | US-09, US-11 | 2 |
| EP-06 Mobile trips and idempotency | US-12, US-13, US-14, US-15 | 4 |
| EP-07 Rules and letters | US-16, US-17, US-18, US-19, US-20, US-21 | 6 |
| EP-08 Dry run, console and release quality | US-22, US-23, US-24, US-25, US-26, US-31, US-32, US-33, US-34 | 9 |

## Traceability to the graded six

| Brief item | Stories | Key tests |
|---|---|---|
| 01 Expired documents block | US-09, US-10, US-11 | `Eligibility_WhenDocumentExpiredAtMidnightDhaka_IsBlocked`, `Assignment_WhenRefused_WritesNoAssignment`, `TripStart_WhenDocumentExpiredAfterAssignment_IsRefused` |
| 02 Retry never doubles a trip | US-12, US-13, US-14, US-15 | `TripStart_WhenTenRetries_ProducesOneTransition`, `TripStart_WhenSameKeyDifferentBody_ReturnsConflict` |
| 03 No data crossing companies | US-03, US-04, US-05 | `VehicleRead_WhenOtherTenant_ReturnsNotFound`, `Driver_WhenReadsAnotherDriversTrip_ReturnsNotFound` |
| 04 Rules, cool-down, language, retry | US-16, US-17, US-18, US-19, US-20, US-21 | `RuleEvaluation_WhenLetterInsideCoolDown_IsSuppressed`, `Outbox_WhenDeliveryFails_RetriesThenDeadLetters` |
| 05 Dry run sends nothing | US-22 | `DryRun_WhenRun_WritesNoLetterOutboxOrAttempt` |
| 06 Templates are text, never code | US-18 | `TemplateRender_WhenScriptContent_IsEncodedNotExecuted` |

US-27 to US-34 support the graded six through access, tenancy and console
coverage. They add no seventh graded behaviour and do not change the six rows
above.

## Revision note

**2026-12-13.** Version 1.1 adds US-27 to US-34 for the sign-in screen, the two
user-administration guards, tenant creation and listing, and the ten console
screens. It adds reactivation to US-02 and the D-01, D-02 and D-03 criteria to
US-08, US-10, US-16, US-17 and US-19. Every new story is Must, and each has at
least three criteria with a refusal or edge case and a Tests line. Existing story
and test IDs are unchanged. The story map now has 34 stories: EP-01 six, EP-02
three, EP-03 two, EP-04 two, EP-05 two, EP-06 four, EP-07 six and EP-08 nine.

## Approval

| Gate | Approver | Date |
|---|---|---|
| User stories | Fuad Hasan, under the initial standing instruction to run inception | 2026-12-11 |
| Decision correction | Fuad Hasan, requested on his behalf | 2026-12-13 |

BMAD agent: Sofia


## Version 1.2 - Gap remediation stories

## US-35 Daily evaluation with catch-up

**As an** HR officer, **I want** published rules evaluated every day automatically,
**so that** a warning is never lost because nobody opened the console.

**Acceptance criteria**

1. **Given** a published rule and a candidate on today's fire date, **When** the
   evaluator runs, **Then** one letter and one outbox row are created.
   (`RuleEvaluation_WhenWorkerRunsTwiceInADay_IssuesOneLetter`)
2. **Given** the evaluator did not run for three days, **When** it starts,
   **Then** it evaluates the missed range once and issues each due letter once.
   (`RuleEvaluation_WhenWorkerMissesDays_CatchesUpOnce`)

## US-36 Warning letters

**As an** HR officer, **I want** to record a warning and have the warning rule
issue a letter, **so that** non-expiry warnings are not handwritten.

**Acceptance criteria**

1. **Given** a driver and a reason, **When** I record a warning, **Then** a
   warning episode exists and is audited. (`Warning_WhenCreated_IsAudited`)
2. **Given** a published warning rule and an episode, **When** the rule runs,
   **Then** one letter is issued in the driver's language.
   (`Warning_WhenCreatedAndRuleRun_IssuesOneLetter`)
3. **Given** the same episode, **When** the rule runs again, **Then** no second
   letter is created. (`Warning_WhenRunTwice_DoesNotDuplicate`)

## US-37 Rule version history

**As an** auditor, **I want** every rule version readable, **so that** I can see
what produced a letter.

**Acceptance criteria**

1. **Given** a published rule, **When** I request a new version, **Then** a draft
   with version n+1 and the same lineage exists.
   (`Rule_WhenNewVersionRequested_CreatesDraftNPlusOne`)
2. **Given** version n+1 published, **Then** version n is superseded and still
   readable. (`Rule_WhenNewVersionPublished_OldVersionRemainsReadable`)

## US-38 Console rule editor

**As an** HR officer, **I want** to edit a draft rule in the console, **so that**
I can correct it before publishing.

**Acceptance criteria**

1. **Given** a draft, **When** I change offset, cool-down, template or recipients
   and save, **Then** the draft is updated and revalidated.
   (`Ui_Rules_EditsDraftAndRevalidates`)

## US-39 Console rule run

**As an** HR officer, **I want** to run a published rule from the console,
**so that** I do not need Swagger.

**Acceptance criteria**

1. **Given** a published rule, **When** I press Run, **Then** the API is called
   and issued, suppressed and skipped counts are shown.
   (`Ui_Rules_RunsPublishedRule`)

## US-40 Print-friendly letter

**As an** HR officer, **I want** a print view of a letter, **so that** I can file
or hand it over.

**Acceptance criteria**

1. **Given** a letter, **When** print is requested, **Then** an HTML document with
   the rendered subject and body is returned. (`Letter_WhenPrintRequested_ReturnsHtml`)

## US-41 Letter status follows delivery

**As an** HR officer, **I want** the letter list to show sent, failed and
dead-letter, **so that** I can act on a failed delivery.

**Acceptance criteria**

1. **Given** a delivery failure beyond the retry limit, **Then** the letter shows
   dead_letter and the last error. (`Outbox_WhenDeliveryFails_MarksLetterDeadLetter`)
2. **Given** a successful delivery, **Then** the letter shows sent.
   (`Outbox_WhenDeliverySucceeds_MarksLetterSent`)

## US-42 Multi-recipient delivery

**As an** HR officer, **I want** the rule's recipients to receive the letter,
**so that** the fleet manager and HR are informed.

**Acceptance criteria**

1. **Given** a rule with `driver,fleet_manager`, **When** it runs, **Then** two
   outbox rows exist with resolved addresses.
   (`RuleRun_WhenMultipleRecipients_QueuesOneRowPerRole`)

## US-43 Disable with a reason

**As an** auditor, **I want** the disable reason stored, **so that** I know why a
rule stopped.

**Acceptance criteria**

1. **Given** a published rule, **When** disabled with a reason, **Then** the
   reason is stored and audited. (`Rule_WhenDisabledWithReason_StoresReason`)

## US-44 Dashboard lists

**As an** operations director, **I want** lists of expiring documents, pending
letters and dead letters, **so that** I can act before a trip is blocked.

**Acceptance criteria**

1. **Given** data, **When** the dashboard loads, **Then** the three lists are
   shown. (`Ui_Dashboard_ShowsExpiringPendingAndDeadLetters`)

## US-45 Template management

**As an** HR officer, **I want** to create and approve English and Bangla
templates, **so that** a rule can publish.

**Acceptance criteria**

1. **Given** a template code, **When** I create both languages and approve them,
   **Then** publish is possible. (`Ui_Templates_CreatesAndApproves`)

## US-46 Local mail sink and attempts

**As a** developer, **I want** a local SMTP sink and configurable attempts,
**so that** delivery, retry and dead-letter are demonstrable.

**Acceptance criteria**

1. **Given** the compose stack, **Then** a mail sink is running.
2. **Given** `OUTBOX__MAX_ATTEMPTS`, **Then** the dispatcher uses it.
   (`Outbox_WhenMaxAttemptsConfigured_UsesIt`)

## US-47 Live run guard and template refusal

**As an** HR officer, **I want** a live run bounded to today and a controlled
refusal for a bad template, **so that** nothing is sent early or crashes.

**Acceptance criteria**

1. **Given** a future range, **When** run is called, **Then** it returns 422.
   (`RuleRun_WhenFutureRange_Returns422`)
2. **Given** an unknown placeholder, **When** run is called, **Then** it returns
   409 `TEMPLATE_RENDER_FAILED` and writes no letter.
   (`RuleRun_WhenTemplatePlaceholderUnknown_Returns409`)

## US-48 Quality and tenancy hardening

**As an** assessor, **I want** the required tests and the database boundary,
**so that** the claims are provable.

**Acceptance criteria**

1. `Assignment_WhenPlannedStartAfterExpiry_IsRefused`
2. `RuleEvaluation_WhenFireDateReached_SendsOneLetter`
3. `RuleEvaluation_WhenJobMissesFireDate_SendsOnceOnNextRun`
4. UI flows for assignment refusal and dry run.
5. Console coverage at least 65 percent.
6. A connection without session context sees no tenant rows.
   (`Tenancy_WhenSessionContextMissing_ReturnsNoRows`)

## Revision history

- **2026-12-14.** Version 1.2 adds US-35 to US-48.
