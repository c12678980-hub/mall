// Real SMS delivery for OTP. Supports MSG91 and Twilio; returns sent:false when unconfigured.
export async function sendOtpSms(e164, code) {
  const msg91Key = process.env.MSG91_AUTH_KEY;
  const msg91Template = process.env.MSG91_TEMPLATE_ID;
  if (msg91Key && msg91Template) {
    const mobile = e164.replace(/^\+/, '');
    const res = await fetch('https://control.msg91.com/api/v5/flow/', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authkey: msg91Key },
      body: JSON.stringify({
        template_id: msg91Template,
        short_url: '0',
        recipients: [{ mobiles: mobile, VAR1: code, OTP: code }],
      }),
    });
    const body = await res.text();
    if (!res.ok) {
      console.error('[sms] MSG91 rejected the request:', res.status, body.slice(0, 300));
      return { sent: false, provider: 'msg91', error: 'SMS gateway rejected the request.' };
    }
    return { sent: true, provider: 'msg91' };
  }

  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM;
  if (sid && token && from) {
    const body = new URLSearchParams({
      To: e164,
      From: from,
      Body: `${code} is your JITENDRA STORE verification code. It expires in 5 minutes.`,
    });
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
        'content-type': 'application/x-www-form-urlencoded',
      },
      body,
    });
    if (!res.ok) {
      const text = await res.text();
      console.error('[sms] Twilio rejected the request:', res.status, text.slice(0, 300));
      return { sent: false, provider: 'twilio', error: 'SMS gateway rejected the request.' };
    }
    return { sent: true, provider: 'twilio' };
  }

  return { sent: false, provider: null };
}
