/**
 * ─── Nirakshan AI — Twilio Alert Service ───────────────────────────────────
 * Provides two functions:
 *   sendSmsAlert(incident)     — sends an urgent SMS to the registered number
 *   triggerVoiceCall(incident) — initiates a TTS voice call with the incident
 *
 * Required environment variables in the root .env (or Vercel Env Vars):
 *   TWILIO_ACCOUNT_SID   — your Twilio Account SID (starts with AC…)
 *   TWILIO_AUTH_TOKEN    — your Twilio Auth Token
 *   TWILIO_PHONE_NUMBER  — the Twilio number that sends SMS / calls (+E.164 format)
 *   ALERT_PHONE_NUMBER   — the recipient's phone number (+E.164 format)
 *   API_BASE_URL         — public URL of this server (needed for TwiML webhook)
 *                          e.g. https://your-app.vercel.app or http://localhost:3001
 */

import twilio from 'twilio';

function getTwilioConfig() {
    const {
        TWILIO_ACCOUNT_SID,
        TWILIO_AUTH_TOKEN,
        TWILIO_PHONE_NUMBER,
        ALERT_PHONE_NUMBER,
        API_BASE_URL,
    } = process.env;

    if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN) {
        throw new Error('Twilio credentials (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN) not set in .env');
    }
    if (!TWILIO_PHONE_NUMBER || !ALERT_PHONE_NUMBER) {
        throw new Error('Twilio phone numbers (TWILIO_PHONE_NUMBER, ALERT_PHONE_NUMBER) not set in .env');
    }

    return {
        client: twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN),
        from: TWILIO_PHONE_NUMBER,
        to: ALERT_PHONE_NUMBER,
        apiBaseUrl: API_BASE_URL,
    };
}

/**
 * Send an urgent SMS to the alert phone number.
 * @param {{ id, type, cameraId, severity, confidence, description, lat, lon }} incident
 */
export async function sendSmsAlert(incident) {
    const { client, from, to } = getTwilioConfig();
    // Keep SMS under 160 chars: severity + camera + coords + type
    const lat = incident.lat != null ? Number(incident.lat).toFixed(4) : '?';
    const lon = incident.lon != null ? Number(incident.lon).toFixed(4) : '?';
    const body = `[Nirakshan] ${incident.severity} | ${incident.cameraId} | ${lat},${lon} | ${incident.type} (${incident.confidence}%)`.slice(0, 160);

    const message = await client.messages.create({
        body,
        from,
        to,
    });

    console.log(`[Twilio SMS] ✅ Sent — SID: ${message.sid}`);
    return { sid: message.sid, status: message.status };
}

/**
 * Initiate an automated TTS voice call to the alert phone number.
 * The TwiML XML is served by the /api/twiml endpoint on this same server.
 * @param {{ id, type, cameraId, severity, confidence, description }} incident
 * @param {string} [baseUrl] Optional public origin fallback derived from the incoming request
 */
export async function triggerVoiceCall(incident, baseUrl) {
    const { client, from, to, apiBaseUrl } = getTwilioConfig();

    // Pass the incident data as URL-encoded query params so the TwiML webhook
    // can build a dynamic message without storing state.
    const params = new URLSearchParams({
        type: incident.type,
        cameraId: incident.cameraId,
        severity: incident.severity,
        confidence: String(incident.confidence ?? ''),
        desc: (incident.description ?? '').slice(0, 200),
    });

    const resolvedBaseUrl =
        apiBaseUrl ||
        baseUrl ||
        (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
        (process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`) ||
        `http://localhost:${process.env.PORT || 3001}`;

    const twimlUrl = `${resolvedBaseUrl.replace(/\/$/, '')}/api/twiml?${params}`;

    const call = await client.calls.create({
        url: twimlUrl,
        from,
        to,
    });

    console.log(`[Twilio Call] ✅ Initiated — SID: ${call.sid}`);
    return { sid: call.sid, status: call.status };
}
