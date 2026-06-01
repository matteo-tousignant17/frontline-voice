import express from "express";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const WEBHOOK_SECRET = process.env.VAPI_WEBHOOK_SECRET || "";
const DATA_FILE = path.join(__dirname, "calls.json");

app.use(express.json());

// Verify Vapi's HMAC-SHA256 signature so only Vapi can write results.
function verifySignature(req) {
  if (!WEBHOOK_SECRET) return true; // skip verification in local dev if secret not set
  const signature = req.headers["x-vapi-signature"];
  if (!signature) return false;
  const expected = crypto
    .createHmac("sha256", WEBHOOK_SECRET)
    .update(JSON.stringify(req.body))
    .digest("hex");
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

function loadCalls() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch {
    return [];
  }
}

function saveCalls(calls) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(calls, null, 2));
}

// POST /vapi-events — receives all Vapi webhook events
app.post("/vapi-events", (req, res) => {
  if (!verifySignature(req)) {
    return res.status(401).json({ error: "Invalid signature" });
  }

  const event = req.body;
  const type = event?.message?.type;

  // We only care about end-of-call reports
  if (type !== "end-of-call-report") {
    return res.status(200).json({ received: true });
  }

  const report = event.message;
  const structured = report?.analysis?.structuredData ?? {};
  const summary = report?.analysis?.summary ?? "";
  const success = report?.analysis?.successEvaluation ?? null;

  const record = {
    id: report.call?.id ?? crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    durationSeconds: report.durationSeconds ?? null,
    phoneNumber: report.customer?.number ?? "unknown",
    recordingUrl: report.recordingUrl ?? null,
    transcript: report.transcript ?? null,
    summary,
    successEvaluation: success,
    ...structured,
  };

  const calls = loadCalls();
  calls.unshift(record); // newest first
  saveCalls(calls);

  console.log(`[${record.timestamp}] Call saved — ${record.id} — recommendation: ${record.recommendation ?? "n/a"}`);
  return res.status(200).json({ received: true, id: record.id });
});

// GET /calls — returns all saved call records (used by the dashboard)
app.get("/calls", (req, res) => {
  const calls = loadCalls();
  res.json(calls);
});

// GET /calls/:id — single call record
app.get("/calls/:id", (req, res) => {
  const calls = loadCalls();
  const record = calls.find((c) => c.id === req.params.id);
  if (!record) return res.status(404).json({ error: "Not found" });
  res.json(record);
});

// Serve the dashboard static files
app.use(express.static(__dirname));

app.listen(PORT, () => {
  console.log(`Webhook handler running on http://localhost:${PORT}`);
  console.log(`Dashboard: http://localhost:${PORT}/index.html`);
  console.log(`Calls API: http://localhost:${PORT}/calls`);
});
