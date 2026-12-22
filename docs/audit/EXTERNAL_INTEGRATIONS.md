# External Integrations — DemandFlow Bridge

**Source:** `includes/ai/*`, `includes/functions.php`, `api/v1/webhook_lead.php`, `api/v1/incentives/lib/payment-provider.php`, `tools/transcript_worker.php`

---

## 1. Google Gemini AI (Audio Transcription & Formatting)

- **Files:** `includes/ai/AIConfig.php`, `GeminiClient.php`, `GeminiTranscriber.php`, `GeminiFormatter.php`, `TranscriptPromptBuilder.php`, `TranscriptRuleEngine.php`, `TranscriptRepository.php`, `tools/transcript_worker.php`.
- **Configuration (`app_settings`):**
  - `qa.ai.enabled`, `qa.ai.gemini_api_key` (server-side only, masked in UI), `qa.ai.processing_mode` (`automatic`), `qa.ai.transcription_model` (`gemini-1.5-flash`), `qa.ai.formatting_model` (`gemini-1.5-flash`), `qa.ai.output_language`, `qa.ai.transcript_prompt`, `qa.ai.exclusions`, `qa.ai.replacements`, `qa.ai.exceptions`, `qa.ai.preserve_numbers/emails/phones/names`, `qa.ai.speaker_labels`, `qa.ai.max_retries` (default 3).
- **Pipeline:**
  1. Audio uploaded -> `registerRecordingForTranscription()` creates job in `call_transcripts` (`status = 'pending'`).
  2. CLI worker `tools/transcript_worker.php` atomically claims pending job (`claimPendingJob()`).
  3. Stage 1: `GeminiTranscriber::transcribe()` uploads audio via Gemini File API (`uploadFile()`) and calls `generateContent()` -> saves `raw_transcript` + `detected_language`.
  4. Stage 2: `TranscriptRuleEngine::process()` applies deterministic exclusions, replacements, and protected-entity preservation -> saves `filtered_transcript`.
  5. Stage 3: `TranscriptPromptBuilder::buildPrompt()` + `GeminiFormatter::format()` -> saves `formatted_transcript`, `prompt_snapshot`, `rules_snapshot`.
  6. QA reviews/edits in UI (`modules/qa/transcript_action.php`) -> `saveFinalTranscript()` stores `final_transcript` + `reviewed_by`.

---

## 2. Payout / Payment Providers (`api/v1/incentives/lib/payment-provider.php`)

- **Abstraction:** `PaymentProviderInterface` (`createPayout`, `getPayoutStatus`, `verifyWebhookSignature`).
- **Supported Adapters:**
  - `MockPaymentProvider` (sandbox simulation; `amount == 999.99` triggers simulated `INSUFFICIENT_FUNDS` failure).
  - Production adapters referenced in docblocks/config: **RazorpayX** and **Cashfree** (`bank_transfer` / IMPS or `upi`).
- **Webhook Receiver:** `api/v1/incentives/webhook.php` validates provider signature and updates `daily_incentive_payouts`, `incentive_payment_attempts`, `incentive_payout_events`.

---

## 3. Inbound Lead Webhook (`api/v1/webhook_lead.php`)

- **Endpoint:** `POST /api/v1/webhook_lead.php`
- **Auth:** Shared secret (`WEBHOOK_SECRET_KEY`, default `'whsec_demandflow_live_sync_2026'` — **must be moved to env/secrets in 2.0**) via `?secret=`, `X-Webhook-Secret`, `X-API-Key`, or `Authorization: Bearer`.
- **Behavior:** Accepts single JSON lead object or batch array (`data` or root array) and upserts into `leads`.

---

## 4. USD → INR FX Rate Sync (`includes/functions.php` & `modules/sales/fx-sync-cron.php`)

- **Functions:** `fetchUsdInrRateFromGoogleFinance()`, `fetchUsdInrRateFromFrankfurter()`, `ensureUsdInrRateForDate()`.
- **Primary Source:** Google Finance HTML scrape (`https://www.google.com/finance/quote/USD-INR`).
- **Fallback Source:** Frankfurter API (`https://api.frankfurter.app/...`).
- **Storage:** `fx_rates` table (`rate_date`, `usd_to_inr`, `source`).
- **Auth:** Cron endpoint uses scheduler token from `getSalesFxSchedulerToken()`.

---

## 5. SMTP Email Delivery (`includes/functions.php`)

- **Functions:** `dfSmtpSendMail()`, `sendEmailViaSmtp()`.
- **Config:** Stored in `app_settings` (SMTP host, port, encryption, username, password, from email/name).
- **Used For:** Password resets (`password_resets`), notification digests (`notification_digest_queue`), system alerts.

---

## 6. Google Sheets Lead Push (`includes/functions.php`)

- **Function:** `pushLeadToGoogleSheet(string $campaignName, array $leadData): bool` (line 7918) — stub/integration hook for external Google Sheets sync.

---

## 7. URL Preview Metadata Fetcher (`includes/functions.php`)

- **Functions:** `fetchUrlPreviewMeta()`, `getUrlPreviewCached()`.
- **Behavior:** SSRF-guarded (`isSafeExternalUrl()` blocks private/reserved IPs) HTTP fetch of OpenGraph/HTML meta tags for chat/task links, cached in `url_previews`.

---

## 8. Target Biometric Integration (New in 2.0)

- Not present in legacy PHP source (`hr_attendance_days` only has manual/web `punchIn()` / `punchOut()`).
- In 2.0, a decoupled Biometric Device Integration Layer will ingest punches into the attendance service with duplicate-punch prevention and device health monitoring.
