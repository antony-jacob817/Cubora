const nodemailer = require('nodemailer');

const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
const BREVO_TIMEOUT_MS = 10_000;
const MAX_DAILY_BREVO_EMAILS = 280;
const ADMIN_ALERT_COOLDOWN_MS = 5 * 60 * 1000;
const MAX_ALERT_ENTRIES = 500;

let brevoDailyCount = 0;
let brevoDailyKey = new Date().toISOString().slice(0, 10);
const adminAlertCooldowns = new Map();

function checkAndIncrementBrevoQuota() {
  const todayKey = new Date().toISOString().slice(0, 10);
  if (todayKey !== brevoDailyKey) {
    brevoDailyKey = todayKey;
    brevoDailyCount = 0;
  }
  if (brevoDailyCount >= MAX_DAILY_BREVO_EMAILS) {
    return false;
  }
  brevoDailyCount += 1;
  return true;
}

function shouldSendAdminAlert(matchId, alertKey = null) {
  const now = Date.now();
  for (const [k, ts] of adminAlertCooldowns.entries()) {
    if (now - ts >= ADMIN_ALERT_COOLDOWN_MS) adminAlertCooldowns.delete(k);
  }
  const key = alertKey
    ? String(alertKey)
    : matchId
      ? `match:${String(matchId)}`
      : 'global';
  const lastSent = adminAlertCooldowns.get(key);
  if (lastSent && now - lastSent < ADMIN_ALERT_COOLDOWN_MS) {
    return false;
  }
  while (adminAlertCooldowns.size >= MAX_ALERT_ENTRIES) {
    const oldest = adminAlertCooldowns.keys().next().value;
    if (oldest === undefined) break;
    adminAlertCooldowns.delete(oldest);
  }
  adminAlertCooldowns.set(key, now);
  return true;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isConfiguredValue(val) {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  return (
    !lower.includes('your_') &&
    !lower.includes('placeholder') &&
    !lower.includes('example.com') &&
    !lower.startsWith('<')
  );
}

function isBrevoConfigured() {
  return isConfiguredValue(process.env.BREVO_API_KEY);
}

function isSmtpConfigured() {
  return (
    isConfiguredValue(process.env.SMTP_HOST) &&
    isConfiguredValue(process.env.SMTP_USER) &&
    isConfiguredValue(process.env.SMTP_PASS)
  );
}

function buildTransporter() {
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure =
    process.env.SMTP_SECURE === 'true' ||
    (process.env.SMTP_SECURE !== 'false' && port === 465);

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST.trim(),
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER.trim(),
      pass: process.env.SMTP_PASS.trim()
    }
  });
}

async function sendViaBrevo({ to, subject, text, html }) {
  const senderEmail = (process.env.EMAIL_FROM_ADDRESS || process.env.SMTP_USER || '').trim();
  if (!isConfiguredValue(senderEmail)) {
    throw new Error('EMAIL_FROM_ADDRESS is not configured for Brevo email delivery.');
  }
  if (!checkAndIncrementBrevoQuota()) {
    throw new Error('Daily email delivery quota reached. Please try again tomorrow.');
  }

  const senderName = (process.env.EMAIL_FROM_NAME || 'Cubora').trim() || 'Cubora';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), BREVO_TIMEOUT_MS);

  try {
    const res = await fetch(BREVO_ENDPOINT, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'api-key': process.env.BREVO_API_KEY.trim(),
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text
      })
    });

    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      console.error('Brevo API delivery failed:', res.status, bodyText.slice(0, 300));
      throw new Error(`Brevo email delivery failed (${res.status}).`);
    }

    return { delivered: true, mode: 'brevo' };
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error('Brevo email delivery timed out.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

async function sendViaSmtp({ to, subject, text, html }) {
  const transporter = buildTransporter();
  const from = process.env.SMTP_FROM?.trim() || `"Cubora" <${process.env.SMTP_USER.trim()}>`;

  await transporter.sendMail({
    from,
    to,
    subject,
    text,
    html
  });

  return { delivered: true, mode: 'smtp' };
}

function buildOtpHtml(otp, recipientName = 'Cuber') {
  return `
  <!DOCTYPE html>
  <html>
    <body style="margin:0;padding:24px;background-color:#0b0c10;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e5e7eb;">
      <table width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;margin:0 auto;background:#14161a;border:1px solid rgba(255,255,255,0.1);border-radius:16px;overflow:hidden;">
        <tr>
          <td style="padding:28px 28px 16px 28px;text-align:center;">
            <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;">Cubora</div>
            <div style="font-size:12px;color:#9ca3af;margin-top:4px;text-transform:uppercase;letter-spacing:0.12em;">Email Verification</div>
          </td>
        </tr>
        <tr>
          <td style="padding:8px 28px 28px 28px;text-align:center;">
            <p style="font-size:14px;color:#d1d5db;line-height:1.6;margin:0 0 20px 0;">
              Hi ${escapeHtml(recipientName || 'Cuber')}, enter this 6-digit verification code to activate your Cubora account:
            </p>
            <div style="display:inline-block;padding:14px 28px;background:#0b0c10;border:1px solid rgba(255,255,255,0.14);border-radius:12px;font-family:'SFMono-Regular',Consolas,monospace;font-size:32px;font-weight:800;letter-spacing:0.25em;color:#ffffff;">
              ${otp}
            </div>
            <p style="font-size:12px;color:#9ca3af;margin:20px 0 0 0;">
              This code expires in <strong style="color:#ffffff;">10 minutes</strong>. If you didn't request this, you can safely ignore this email.
            </p>
          </td>
        </tr>
      </table>
    </body>
  </html>
  `;
}

async function sendVerificationOtpEmail({ to, otp, name }) {
  const subject = `${otp} is your Cubora verification code`;
  const text = `Your Cubora verification code is ${otp}. It expires in 10 minutes.`;
  const html = buildOtpHtml(otp, name);

  if (isBrevoConfigured()) {
    return sendViaBrevo({ to, subject, text, html });
  }
  if (isSmtpConfigured()) {
    return sendViaSmtp({ to, subject, text, html });
  }
  if (process.env.NODE_ENV !== 'production') {
    const line = `[DEV EMAIL OTP] To: ${to} | Code: ${otp} | Expires in 10m`;
    const border = '='.repeat(Math.max(54, line.length + 4));
    console.log(`\n${border}\n  ${line}\n${border}\n`);
    return { delivered: true, mode: 'console' };
  }
  throw new Error('No email delivery transport (Brevo or SMTP) is configured on this server.');
}

async function sendPasswordResetOtpEmail({ to, otp, name }) {
  const subject = `${otp} is your Cubora password reset code`;
  const text = `Your Cubora password reset code is ${otp}. It expires in 10 minutes. If you did not request this, you can safely ignore this email.`;
  const html = buildOtpHtml(otp, name)
    .replace('Email Verification', 'Password Reset')
    .replace('activate your Cubora account', 'reset your Cubora password');

  if (isBrevoConfigured()) {
    return sendViaBrevo({ to, subject, text, html });
  }
  if (isSmtpConfigured()) {
    return sendViaSmtp({ to, subject, text, html });
  }
  if (process.env.NODE_ENV !== 'production') {
    const line = `[DEV PASSWORD RESET OTP] To: ${to} | Code: ${otp} | Expires in 10m`;
    const border = '='.repeat(Math.max(58, line.length + 4));
    console.log(`\n${border}\n  ${line}\n${border}\n`);
    return { delivered: true, mode: 'console' };
  }
  throw new Error('No email delivery transport (Brevo or SMTP) is configured on this server.');
}

async function sendAdminAlertEmail({ subject, summaryLines = [], matchId = null, alertKey = null }) {
  const { getAdminAlertRecipient } = require('../utils/adminConfig');
  const to = getAdminAlertRecipient();
  if (!to) {
    return { delivered: false, mode: 'skipped_no_recipient' };
  }
  if (!shouldSendAdminAlert(matchId, alertKey)) {
    return { delivered: false, mode: 'skipped_cooldown' };
  }

  const cleanSubject = String(subject || 'Cubora Admin Alert').trim();
  const safeLines = (Array.isArray(summaryLines) ? summaryLines : [String(summaryLines)])
    .map((line) => String(line || '').trim())
    .filter(Boolean);
  const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
  const adminUrl = `${frontendUrl}/admin`;

  const esc = escapeHtml;

  const text = [
    cleanSubject,
    '',
    ...safeLines,
    matchId ? `Match ID: ${matchId}` : null,
    '',
    `Review in Admin Console: ${adminUrl}`
  ]
    .filter((l) => l !== null)
    .join('\n');

  const htmlRows = safeLines
    .map(
      (line) =>
        `<li style="margin:6px 0;color:#d1d5db;font-size:13px;line-height:1.5;">${esc(line)}</li>`
    )
    .join('');

  const html = `
  <!DOCTYPE html>
  <html>
    <body style="margin:0;padding:24px;background-color:#0b0c10;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e5e7eb;">
      <table width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#14161a;border:1px solid rgba(255,255,255,0.1);border-radius:16px;overflow:hidden;">
        <tr>
          <td style="padding:24px 28px 12px 28px;">
            <div style="font-size:11px;color:#f59e0b;font-weight:700;text-transform:uppercase;letter-spacing:0.14em;">Cubora Moderation Alert</div>
            <div style="font-size:18px;font-weight:700;color:#ffffff;margin-top:6px;">${esc(cleanSubject)}</div>
          </td>
        </tr>
        <tr>
          <td style="padding:8px 28px 24px 28px;">
            <ul style="margin:0 0 18px 0;padding-left:18px;">${htmlRows}</ul>
            ${matchId ? `<div style="font-family:'SFMono-Regular',Consolas,monospace;font-size:11px;color:#9ca3af;margin-bottom:18px;">Match ID: ${esc(matchId)}</div>` : ''}
            <a href="${esc(adminUrl)}" style="display:inline-block;padding:10px 18px;background:#3b82f6;color:#ffffff;text-decoration:none;border-radius:10px;font-size:13px;font-weight:600;">Open Admin Console</a>
          </td>
        </tr>
      </table>
    </body>
  </html>
  `;

  if (isBrevoConfigured()) {
    return sendViaBrevo({
      to,
      subject: `[Cubora Alert] ${cleanSubject}`,
      text,
      html
    });
  }
  if (isSmtpConfigured()) {
    return sendViaSmtp({
      to,
      subject: `[Cubora Alert] ${cleanSubject}`,
      text,
      html
    });
  }
  if (process.env.NODE_ENV !== 'production') {
    const header = `[DEV ADMIN ALERT] To: ${to} | ${cleanSubject}`;
    const body = [...safeLines, matchId ? `Match ID: ${matchId}` : null, `Review: ${adminUrl}`]
      .filter(Boolean)
      .map((l) => `  ${l}`)
      .join('\n');
    const border = '='.repeat(Math.max(58, header.length + 4));
    console.log(`\n${border}\n  ${header}\n${body}\n${border}\n`);
    return { delivered: true, mode: 'console' };
  }
  console.warn('Admin alert email skipped: neither Brevo nor SMTP is configured in production.');
  return { delivered: false, mode: 'skipped_no_smtp' };
}

module.exports = {
  isBrevoConfigured,
  isSmtpConfigured,
  sendVerificationOtpEmail,
  sendPasswordResetOtpEmail,
  sendAdminAlertEmail
};
