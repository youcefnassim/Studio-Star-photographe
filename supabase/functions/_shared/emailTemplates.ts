/**
 * Templates HTML unifiés Studio Photostar avec échappement strict contre les injections HTML.
 */

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderStudioEmailHtml(params: {
  preheader?: string;
  heading: string;
  paragraphs: string[];
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}): string {
  const paragraphsHtml = params.paragraphs
    .map(
      (line) =>
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:#222222;">${escapeHtml(line)}</p>`,
    )
    .join('');

  const ctaHtml =
    params.ctaLabel && params.ctaUrl
      ? `<p style="margin:28px 0;">
           <a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;background:#C9A96E;color:#111111;padding:13px 26px;text-decoration:none;font-family:Arial,sans-serif;font-size:12px;font-weight:bold;letter-spacing:0.12em;text-transform:uppercase;border-radius:2px;">
             ${escapeHtml(params.ctaLabel)}
           </a>
         </p>`
      : '';

  const footerHtml = params.footerNote
    ? `<p style="margin:18px 0 0;font-size:12px;line-height:1.5;color:#777777;">${escapeHtml(params.footerNote)}</p>`
    : '';

  return `<!doctype html>
<html lang="fr">
  <head><meta charset="utf-8" /></head>
  <body style="margin:0;padding:24px;background:#F8F6F2;font-family:Georgia,serif;color:#111111;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E4DEC9;">
      <tr>
        <td style="background:#111111;padding:24px 32px;border-bottom:2px solid #C9A96E;">
          <span style="font-size:18px;letter-spacing:0.16em;text-transform:uppercase;color:#F8F6F2;">Studio Photostar</span>
        </td>
      </tr>
      <tr>
        <td style="padding:32px;">
          <h1 style="margin:0 0 18px;font-size:26px;font-weight:normal;color:#111111;">${escapeHtml(params.heading)}</h1>
          ${paragraphsHtml}
          ${ctaHtml}
          ${footerHtml}
        </td>
      </tr>
      <tr>
        <td style="background:#F8F6F2;padding:18px 32px;border-top:1px solid #E4DEC9;font-family:Arial,sans-serif;font-size:11px;color:#777777;">
          Studio Photostar — Photographie &amp; Cinématographie de Mariage · Espace privé sécurisé
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendResendEmail(params: {
  to: string[];
  subject: string;
  html: string;
}): Promise<{ delivered: boolean; error?: string }> {
  const resendKey = Deno.env.get('RESEND_API_KEY')?.trim();
  if (!resendKey) {
    return { delivered: false, error: 'RESEND_API_KEY non configurée.' };
  }

  const emailFrom =
    Deno.env.get('EMAIL_FROM')?.trim() ||
    'Studio Photostar <onboarding@resend.dev>';

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: emailFrom,
        to: params.to,
        subject: params.subject,
        html: params.html,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error(
        `sendResendEmail failed (HTTP ${response.status}, from=${emailFrom}): ${errText}`,
      );
      return {
        delivered: false,
        error: `Resend HTTP ${response.status} : ${errText}`,
      };
    }

    return { delivered: true };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erreur réseau Resend.';
    console.error(`sendResendEmail network error (from=${emailFrom}): ${message}`);
    return {
      delivered: false,
      error: message,
    };
  }
}

