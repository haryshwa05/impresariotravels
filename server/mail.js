// Email is optional. Set EMAIL_PROVIDER, EMAIL_API_KEY and EMAIL_FROM to turn it on; nothing else
// in the app depends on it. To add a provider, add one entry here.
const providers = {
  resend: (env, m) => [
    'https://api.resend.com/emails',
    { Authorization: 'Bearer ' + env.EMAIL_API_KEY },
    { from: 'Impresario Tours & Travels <' + env.EMAIL_FROM + '>', to: [m.to], subject: m.subject, text: m.text, ...(m.replyTo && { reply_to: m.replyTo }) },
  ],
  brevo: (env, m) => [
    'https://api.brevo.com/v3/smtp/email',
    { 'api-key': env.EMAIL_API_KEY },
    { sender: { name: 'Impresario Tours & Travels', email: env.EMAIL_FROM }, to: [{ email: m.to }], subject: m.subject, textContent: m.text, ...(m.replyTo && { replyTo: { email: m.replyTo } }) },
  ],
};
export const mailReady = (env) =>
  !!(Object.hasOwn(providers, env.EMAIL_PROVIDER || '') && env.EMAIL_API_KEY && env.EMAIL_FROM);

// Plain text only, so nothing a visitor types can become markup in the owner's inbox.
export async function sendMail(env, message) {
  if (!mailReady(env)) return false;
  const [url, headers, body] = providers[env.EMAIL_PROVIDER](env, {
    ...message,
    subject: message.subject.replace(/[\r\n]+/g, ' ').slice(0, 180),
  });
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) console.error('Email provider refused a message', res.status);
    return res.ok;
  } catch (e) {
    console.error('Email provider unreachable', e?.name);
    return false;
  }
}
