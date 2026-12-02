# AI analysis notes

Notes for developers and Claude. Read before changing AI analysis, API key handling or provider code.

- Gated by the `ai_analysis` flag (default off per user). All `/api/ai/*` routes require it; the page redirects when it is off.
- Providers use the official SDKs (`@anthropic-ai/sdk`, `openai`), never hand-written HTTP. The SDKs get an injectable `fetch`, which is how the adapters are tested. The Anthropic SDK 1.x sends `Authorization: Bearer`, not `x-api-key`. OpenAI uses the Responses API with `store: false` (health data must not be stored at the provider). Models are listed live with the user's key (no hard-coded model lists). `claude-opus-5-5` is only the pre-selected suggestion if the account has it.
- Not enabled on purpose: server-side refusal fallbacks (beta parameter we cannot verify without a live key). A refusal is mapped to `ai_refused`. Provider code is tested against stubbed HTTP; a live OpenAI call has been run and works, a live Anthropic call has not.
- Keys: AES-256-GCM (`lib/secret-box.ts`), ciphertext `v1.<keyId>.<iv>.<tag>.<data>`, bound to `userId:provider` as associated data so a copied value is unreadable for another user. Master key from `API_KEY_ENCRYPTION_KEY`; rotate by setting the new key and listing the old one in `API_KEY_ENCRYPTION_KEY_PREVIOUS`. Keys are never returned, only `last4`. Never log keys, prompts or provider error bodies.
- Consent: required before any send, versioned (`AI_CONSENT_VERSION`); bump it when the consent text changes, old consents become void. Withdrawing is always possible.
- The preview and the request are built by the same function (`services/ai/payload.ts`); `payloadHash` (sha256 of system + user message) is returned by both so the UI can show that exactly the previewed data was sent. Notes, email and name are never sent. User text is JSON inside `<data>` tags, the system prompt calls it untrusted; the answer is rendered as plain text only.
- `AI_MOCK_PROVIDER=true` (dev, tests, E2E) replaces both providers; keys `mock-invalid`, `mock-ratelimit`, `mock-refuse`, `mock-down`, `mock-broken` simulate failures. It is refused in production by `loadConfig`.
