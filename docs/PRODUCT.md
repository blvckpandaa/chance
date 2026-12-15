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

- Patient journey stages: screening → follow-up → diagnosis → treatment.
- Group projections by patient, clinic and study date. BI-RADS 0, 3, 4 or 5 on any projection opens a follow-up.
- A doctor's stage decision or a later study in the same clinic with all projections reported and no repeat referral closes the follow-up. A booking or attendance alone leaves it open.
- Link a follow-up booking to the specific referral. Only an upcoming linked booking pauses its reminders. An ordinary booking keeps its own purpose.
- Attaching an existing patient cannot change her assigned clinic.
- Patients, doctors, clinic admins and the platform admin sign in via Telegram. The Mini App validates the launch signature. A browser also requires the one-time code from the bot. On first use the account holder shares their own +998 contact in Telegram. The server assigns the role from the verified account.
- Telegram reminders require a separate opt-in. SMS sign-in and fallback delivery require a configured provider in production.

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
