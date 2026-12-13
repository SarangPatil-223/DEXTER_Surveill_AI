import './env.js';
import { sendSmsAlert, triggerVoiceCall } from './twilioService.js';

async function run() {
    console.log("Testing Twilio SMS to", process.env.ALERT_PHONE_NUMBER);
    try {
        const res = await sendSmsAlert({
            severity: 'CRITICAL',
            cameraId: 'TEST-001',
            type: 'Test Event',
            confidence: 99,
            description: 'This is a test message from the CLI'
        });
        console.log("SMS Success:", res);
    } catch (e) {
        console.error("SMS Error:", e.message);
        if (e.code) console.error("Twilio Error Code:", e.code);
    }
}

run();
