import nodemailer from 'nodemailer';
import { config } from '../config/env.js';

let transporter = null;

export function isMailConfigured() {
  return Boolean(config.smtp.host);
}

function getTransporter() {
  if (!isMailConfigured()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: config.smtp.user
        ? { user: config.smtp.user, pass: config.smtp.pass }
        : undefined,
      pool: true,
      maxConnections: 3,
    });
  }
  return transporter;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Envía la notificación de un formulario público.
 * @returns {Promise<{status:'sent'|'skipped'|'error', messageId?:string, error?:string}>}
 */
export async function sendFormEmail({ form, data, files }) {
  const transport = getTransporter();
  if (!transport) {
    console.warn('[mail] SMTP no configurado; envío omitido para el formulario', form.slug);
    return { status: 'skipped' };
  }

  const configured = Array.isArray(form.settings?.recipients)
    ? form.settings.recipients.filter(Boolean)
    : [];
  const recipients = configured.length > 0
    ? configured
    : String(config.mail.to || '').split(',').map((item) => item.trim()).filter(Boolean);

  if (recipients.length === 0) {
    console.warn('[mail] Sin destinatarios para el formulario', form.slug);
    return { status: 'skipped' };
  }

  const subject = (form.settings?.subject || `Nuevo mensaje: ${form.name}`).slice(0, 180);
  const rows = Object.entries(data)
    .map(
      ([key, value]) => `
        <tr>
          <td style="padding:8px 12px;border-bottom:1px solid #eee;font-weight:600;vertical-align:top">${escapeHtml(key)}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #eee;white-space:pre-wrap">${escapeHtml(
            Array.isArray(value) ? value.join(', ') : value
          )}</td>
        </tr>`
    )
    .join('');

  const attachments = (files || []).map((file) => ({
    filename: file.originalname,
    content: file.buffer,
    contentType: file.mimetype,
  }));

  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#111">
      <h2 style="margin:0 0 4px">${escapeHtml(form.name)}</h2>
      <p style="margin:0 0 20px;color:#666">Enviado desde ${escapeHtml(config.appUrl)}</p>
      <table style="border-collapse:collapse;width:100%;max-width:640px">${rows}</table>
      ${attachments.length ? `<p style="margin-top:16px;color:#666">${attachments.length} archivo(s) adjunto(s).</p>` : ''}
    </div>`;

  try {
    const info = await transport.sendMail({
      from: config.mail.from,
      to: recipients.join(','),
      subject,
      html,
      text: Object.entries(data).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`).join('\n'),
      attachments,
    });
    return { status: 'sent', messageId: info.messageId };
  } catch (error) {
    console.error('[mail] Error al enviar formulario:', error.message);
    return { status: 'error', error: error.message };
  }
}
