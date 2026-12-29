function getAdminEmails() {
  return String(process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

function isAdminEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const allowlist = getAdminEmails();
  if (allowlist.length === 0) return false;
  return allowlist.includes(email.trim().toLowerCase());
}

function getAdminAlertRecipient() {
  const explicit = String(process.env.ADMIN_ALERT_EMAIL || '').trim();
  if (explicit) return explicit;
  const allowlist = getAdminEmails();
  return allowlist.length > 0 ? allowlist[0] : '';
}

module.exports = {
  getAdminEmails,
  isAdminEmail,
  getAdminAlertRecipient
};
