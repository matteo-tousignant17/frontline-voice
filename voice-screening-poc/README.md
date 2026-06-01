# Frontline Voice Screener — POC

A Vapi-powered AI voice agent that conducts 2–3 minute inbound phone screens for frontline candidates. Results are captured via webhook and displayed in a real-time dashboard.

## Stack

| Layer | Tool |
|---|---|
| Telephony + orchestration | [Vapi](https://vapi.ai) |
| LLM | Claude (claude-sonnet-4-6 via Vapi) |
| Voice | ElevenLabs `nova` (via Vapi) |
| Webhook server | Node.js + Express |
| Dashboard | Vanilla HTML/JS (zero dependencies) |

---

## Setup

### 1. Prerequisites

- A [Vapi account](https://dashboard.vapi.ai) (free tier works for testing)
- Node.js 18+
- A public HTTPS URL for your webhook (use [ngrok](https://ngrok.com) locally: `ngrok http 3000`)

### 2. Install dependencies

```bash
cd voice-screening-poc
npm install
```

### 3. Create the Vapi assistant

1. Log in to [dashboard.vapi.ai](https://dashboard.vapi.ai)
2. Go to **Assistants → Create Assistant**
3. Paste the contents of `vapi-agent-config.json` into the JSON editor
4. Replace `{{SYSTEM_PROMPT}}` in the config with the full text from `system-prompt.txt`
5. Set `serverUrl` to your public webhook URL + `/vapi-events`
   - Example: `https://abc123.ngrok.io/vapi-events`
6. Save the assistant and note the **Phone Number** assigned to it

### 4. Configure the webhook secret (optional but recommended)

```bash
export VAPI_WEBHOOK_SECRET=your_secret_from_vapi_dashboard
```

In the Vapi dashboard, set the same secret under **Assistant → Server URL Secret**.

### 5. Start the server

```bash
npm start
# → Running on http://localhost:3000
```

### 6. Make a test call

Dial the Vapi phone number from step 3. Go through the 2-minute screen. Within seconds of hanging up, the structured result appears at:

- **Dashboard**: `http://localhost:3000/index.html`
- **JSON API**: `http://localhost:3000/calls`

---

## Demo walk-through

1. Open `http://localhost:3000/index.html` — show the empty dashboard
2. Dial the Vapi number from your phone
3. Go through the screen live (~2 min)
4. Hang up → the result card appears in the dashboard automatically (15-second auto-refresh)
5. Click the row to open the detail modal — show the structured JSON output
6. Point to `"recommendation": "advance"` → **"This field is what plugs into your ATS"**

---

## Files

| File | Purpose |
|---|---|
| `vapi-agent-config.json` | Vapi assistant definition — model, voice, analysis plan, structured output schema |
| `system-prompt.txt` | Aria's persona, screening script, and edge-case handling |
| `webhook-handler.js` | Express server that receives Vapi end-of-call events and stores results |
| `index.html` | Real-time dashboard — shows call results, stats, and structured JSON |
| `package.json` | Node dependencies |

---

## Customisation

### Change the role / company
Edit the `firstMessage` field in `vapi-agent-config.json` and update the persona section of `system-prompt.txt`.

### Add screening questions
Extend Stage 3 in `system-prompt.txt` and add corresponding fields to the `structuredDataSchema` in `vapi-agent-config.json`.

### Persist to a database
Replace the `loadCalls` / `saveCalls` functions in `webhook-handler.js` with your preferred DB client (Postgres, Supabase, etc.).

### Connect to an ATS
After saving a call record, POST the structured data to your ATS webhook using the `recommendation: "advance"` field as a trigger.

---

## Structured output schema

```json
{
  "candidate_name": "Jordan Lee",
  "shift_preference": "morning",
  "authorized_to_work": true,
  "meets_physical_requirements": true,
  "transportation": true,
  "motivation": "Wants stable hours and a short commute",
  "recommendation": "advance",
  "decline_reason": null,
  "notes": "Available to start next week. Asked about growth path."
}
```

`recommendation` values:
- **`advance`** — meets all criteria, pass to recruiter
- **`hold`** — incomplete information, follow-up needed
- **`decline`** — does not meet a hard requirement

---

## Local development with ngrok

```bash
# Terminal 1
npm start

# Terminal 2
ngrok http 3000
# Copy the https:// URL → paste into Vapi dashboard as serverUrl
```

---

## Cost estimate

| Component | Cost |
|---|---|
| Vapi (phone + orchestration) | ~$0.05–0.10 / min |
| Claude claude-sonnet-4-6 | ~$0.003 / call (2-min screen) |
| ElevenLabs (via Vapi) | included in Vapi voice cost |
| **Total per screen** | **~$0.15–0.25** |

At $0.25/call, screening 200 candidates costs **~$50** — vs. $2,500+ in recruiter time at $15/hour for 10-minute screens.
