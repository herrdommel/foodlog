# Privacy policy

Last updated: [DATE]

## 1. Who is responsible

[NAME OF THE OPERATOR]
[STREET AND NUMBER]
[POSTCODE AND CITY], [COUNTRY]
Email: [CONTACT EMAIL FOR PRIVACY REQUESTS]

## 2. What this service does

Foodlog I/O is a diary in which you record food, drinks, symptoms, stool consistency, medication, sleep and stress. It helps you find patterns, for example possible intolerances. The statistics are hints and not a medical diagnosis.

## 3. Which data we process and why

**Account data** (name, email address, password hash, language, time zone, avatar). We need it to provide your account. Legal basis: performance of the contract, Art. 6(1)(b) GDPR. Passwords are stored only as a salted Argon2 hash.

**Diary and health data** (entries, ingredients, symptoms, stool entries, medication, sleep and stress entries, notes, templates). This is data concerning health, a special category under Art. 9 GDPR. We process it only to provide the diary and the analysis you use. Legal basis: your explicit consent, Art. 9(2)(a) GDPR, which you give when you register. You can withdraw it at any time by deleting your account.

**Technical data.** The server temporarily processes your IP address and request data to deliver the service and to protect it against abuse. [DESCRIBE SERVER LOG RETENTION, FOR EXAMPLE: Log files are deleted after 14 days.] Legal basis: legitimate interest in a secure operation, Art. 6(1)(f) GDPR.

**Cookies.** We only set technically necessary cookies: `foodlog_session` keeps you signed in, and while you sign in with a second factor or a passkey a short-lived cookie (`foodlog_mfa`, `foodlog_webauthn`) links the steps. They are not used for tracking. We use no analytics and no advertising services.

**Second factor and passkeys.** If you turn them on, we store the secret of your authenticator app (encrypted), the public key and name of each passkey with the dates it was added and last used, and hashes of your recovery codes. A passkey's private key never leaves your device or password manager. We do not process biometric data. Legal basis: our legitimate interest and yours in securing your account, Art. 6(1)(f) GDPR.

**Emails.** We send emails that are needed for your account (confirmation, password reset, email change, invitations). They are sent through [NAME OF THE MAIL SERVER OR PROVIDER].

**Contact form.** If you write to us through the contact form, we process your name, email address and message to answer it. The details are sent by email to our mailbox and are not stored in the application. [RETENTION OF ENQUIRIES, FOR EXAMPLE: We delete the enquiry six months after it was handled.] Legal basis: legitimate interest in answering enquiries, Art. 6(1)(f) GDPR, and for contract-related enquiries Art. 6(1)(b) GDPR.

## 4. Optional services

**Sign in with Google.** If you choose it, you are redirected to Google. Google tells us your email address, your name and that the address is verified. Google's privacy policy applies to its processing.

**Barcode lookup.** When you look up a barcode, our server asks the product database Open Food Facts (a project of Open Food Facts, a non-profit based in France) for the product. Only the barcode number and the address of our server are sent, nothing that identifies you. The product data is used under the Open Database License. The product's name, ingredients and allergens are shown to you and only saved if you add them to a meal.

**Photo recognition.** Photo recognition is optional and requires the AI settings and your own API key. When you choose a photo and start the recognition, the photo is reduced in size, stripped of metadata such as the location, and sent to the selected provider (Anthropic or OpenAI), which suggests ingredients. We do not store the photo. A photo can show more than you intend, for example people or documents. Legal basis: your explicit consent, Art. 9(2)(a) GDPR, which you give separately for photos in the AI settings and can withdraw there. The provider processes the photo under its own terms, see the AI analysis above for the transfer to the USA.

**AI analysis.** The AI analysis is optional and only runs when you start it. It requires your own API key from Anthropic or OpenAI. When you start it, the selected provider receives a summary of the period you chose: diary entries (type, time, title, ingredients, symptom, severity, stool type, and, if you track them, sleep duration and quality and stress level) and the statistical pre-analysis. Names, email address and notes are not sent. Before sending you can see exactly which data will be transmitted. Legal basis: your explicit consent, Art. 9(2)(a) GDPR, which you give separately in the AI settings and can withdraw there. Your API key is stored encrypted and is only used for your requests. The provider processes the data under its own terms (Anthropic PBC and OpenAI, both based in the USA); transfers to the USA rely on [LEGAL BASIS, FOR EXAMPLE THE EU-US DATA PRIVACY FRAMEWORK OR STANDARD CONTRACTUAL CLAUSES, TO BE CONFIRMED]. For OpenAI, we ask that the data is not stored. Please also read the providers' privacy policies.

## 5. How long we keep data

- Account, diary data and settings: until you delete your account. Deletion removes them immediately and permanently.
- Confirmation and password reset links: removed 7 days after they expire or are used.
- Invitations: the invited email address is removed 7 days after the invitation was used or expired; the invitation itself is deleted after 90 days.
- Unfinished second-factor sign-ins and passkey challenges: valid for 5 minutes, removed by the daily cleanup.
- Failed sign-in counters (a one-way hash of the email address and a number): removed after at most 24 hours.
- Administration log (who changed what): 12 months. It refers to accounts by internal ID, not by name or email.
- Backups: [DESCRIBE BACKUPS, FOR EXAMPLE: encrypted backups are kept for 30 days, so deleted data can remain there until then].

## 6. Who receives data

- Hosting: [HOSTING PROVIDER AND LOCATION].
- Email delivery: [MAIL PROVIDER, IF ANY].
- Google, Anthropic, OpenAI or Open Food Facts only if you use the optional services described above.

We do not sell data and do not pass it on for advertising.

## 7. Your rights

You have the right to access, rectification, erasure, restriction of processing, data portability and to object. You can download all your data as a JSON file and delete your account in your profile. You can withdraw consents at any time with effect for the future. You also have the right to lodge a complaint with a supervisory authority, for example the authority responsible for [YOUR FEDERAL STATE OR COUNTRY].

For requests write to [CONTACT EMAIL FOR PRIVACY REQUESTS].

## 8. Security

The connection is encrypted with TLS. Passwords are hashed with Argon2. API keys for the AI analysis are encrypted. Access to administration is limited to a few people and is logged.

## 9. Changes

We update this policy when the service changes. The date at the top shows the current version.
