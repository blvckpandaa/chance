# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Patients:** women in Uzbekistan, mostly 35+, who want to know their breast cancer risk, keep to a mammography schedule and see their results. They arrive about equally from a phone and from a computer, so every patient screen must work fully at phone width and at desktop width. Languages: Uzbek (Latin script) and Russian.
- **Doctors (mammologists, radiologists):** work at a clinic computer. They upload a study, view the image (and, when a model exists, the AI heatmap beside it), write a BI-RADS report, run the follow-up list and their appointment schedule. A phone is used only for quick checks.
- **Clinic administrators:** at a computer; manage the clinic's doctors and read clinic statistics.
- **Superadmin:** at a computer; manages clinics and clinic administrators, sees statistics across clinics.

## Product Purpose

Help women get screened on time and get the right follow-up. A patient normally answers six or seven questions (Gail model / NCI BCRAT) with age taken from her profile, gets her 5-year and lifetime risk with a plain-language explanation and a mammography interval, receives reminders by Telegram or SMS, books an appointment, and sees her doctor's conclusion. A doctor gets an AI hint on the image. Success: patients finish the questionnaire, come for mammography on schedule, and those referred complete follow-up.

## Positioning

Risk assessment, reminders, booking, doctor's report and AI hint in one place, in Uzbek and Russian, with data stored in Uzbekistan. The platform never diagnoses: the final conclusion is always the doctor's, and the AI is only a hint to the doctor.

## Operating Context

- The [regional directory](../backend/clinics/directory.json) lists 42 facilities and 42 clinicians from public sources reviewed on 15 December 2026. Each region has three of each. The service belongs to the facility. A clinician's specialty alone does not establish who performs a particular examination. Confirm availability by phone.
- Patients can browse `/clinics` without signing in, or save an optional region in their profile. A different selection in the directory affects that visit only. In online booking, local clinics appear first and the referring clinic stays available.
- The [map](../frontend/src/pages/ClinicMap.tsx) shares filters with the list. Each facility has a published marker and source. Pins identify facilities and may differ from the entrance. Nearby search uses straight-line distances and initially fits the three nearest matches. Choosing an origin clears the region filter for that search, including clinics across regional boundaries.
- Position requests follow a tap. The [Telegram location bridge](https://core.telegram.org/bots/webapps#locationmanager) or browser provides a single fix. Manual selection works without permission. Chance computes distances in memory and sends no patient coordinates to its API. [OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) receives tile requests for the visible area. The directions link sends the selected clinic's coordinates to Google Maps.
- `GET /api/clinics/directory/` reads the versioned data file. The optional `region` query accepts a [region code](../backend/core/regions.py). To update a listing, recheck the facility phone, address, service and staff affiliation against the linked sources, edit the file and restart the API. Directory updates never provision accounts, slots or access to records.
- Patient journey stages: screening → follow-up → diagnosis → treatment.
- Group projections by patient, clinic and study date. BI-RADS 0, 3, 4 or 5 on any projection opens a follow-up.
- A doctor's stage decision or a later study in the same clinic with all projections reported and no repeat referral closes the follow-up. A booking or attendance alone leaves it open.
- Link a follow-up booking to the specific referral. Only an upcoming linked booking pauses its reminders. An ordinary booking keeps its own purpose.
- Attaching an existing patient cannot change her assigned clinic.
- Patients share their own +998 contact on their first Telegram sign-in. The Mini App opens `/telegram`, where the server verifies the launch signature and timestamp. On the website, patients enter the one-time code from the bot at `/login`. Both routes open the same patient account.
- Telegram reminders require a separate opt-in. SMS sign-in is limited to patients, including in development. Production SMS delivery requires a configured provider.
- Doctors and clinic administrators sign in at `/staff/login` with a clinic code, an individual login and a password. The platform administrator uses the same form with the code `CHANCE`. A staff phone number is for contact only. A patient using that number has a separate account.
- The platform administrator invites clinic administrators and can reset their passwords. Clinic administrators invite doctors and can reset passwords for doctors at their clinic. The issuer shares the generated credentials privately. Staff can change their own password from the account menu. A change or reset invalidates previous work sessions.

## Capabilities and Constraints

- React + Vite + TypeScript frontend, plain CSS; i18n with i18next (ru default, uz).
- Gail risk matches the NCI calculator on 14 reference cases; it uses US White-women tables and is not validated for women in Uzbekistan — the UI must say so.
- AI model is not trained yet; the AI hint is shown as unavailable until it is. Patients never see AI output.
- Prices $5 and $30 may be shown; online payment is out of scope for the MVP.
- Out of scope: native mobile apps (responsive site instead), comparison of studies across years, clinic system integrations.

## Brand Commitments

- **Chance** uses the crowned pink ribbon and geometric lettering from the supplied logo. Use dark ink for the crown and lettering, light backgrounds and rose accents throughout. Keep yellow out of the interface.
- Interface languages: Uzbek and Russian, equal standing.
- Wording is calm and plain; never alarming, never implies a diagnosis.

## Evidence on Hand

- No real patient testimonials, clinic partners, statistics or photos exist. Do not invent them.
- Demo data in `seed_demo --content` is synthetic (drawn images, fictional patients) and must be labelled as such wherever it could be mistaken for real.

## Product Principles

1. The doctor decides; the platform informs. AI and risk numbers are always framed as guidance.
2. Every patient screen answers "what does this mean for me, and what do I do next?"
3. Calm over alarm: a high risk is shown clearly, with the next step beside it.
4. Equal Uzbek and Russian: no layout may break with longer Uzbek strings.
5. Clinic screens favour speed and scanability over decoration.

## Accessibility & Inclusion

- Many patients are 40+: readable body size, high contrast, large touch targets, no information carried by colour alone.
- Must work on low-end Android phones and slow connections; no heavy assets on patient screens.
