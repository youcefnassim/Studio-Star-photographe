# Emails Transactionnels & Modèles — Studio Photostar

## 1. Couverture des 8 scénarios email
| Scénario | Déclencheur / Origine | Statut de vérification |
| --- | --- | --- |
| Invitation client / partenaire | Edge Function `invite-client` | Confirmation HTTP Resend requise (rollback DB si échec) |
| Invitation membre d'équipe | Edge Function `invite-team` | Confirmation HTTP Resend requise (rollback DB si échec) |
| Confirmation de réservation | Edge Function `create-booking` | Journalisée dans `audit_logs.metadata.email_delivered` |
| Album publié | Edge Function `publish-album` | Compteur `emailsDelivered` retourné à l'UI |
| Nouvelles photos disponibles | Edge Function `send-notification` (`new_photos`) | Confirmation HTTP Resend requise |
| Vidéo disponible | Edge Function `send-notification` (`video_available`) | Confirmation HTTP Resend requise |
| Paiement enregistré | Edge Function `send-notification` (`payment_recorded`) | Confirmation HTTP Resend requise |
| Réinitialisation de mot de passe | Supabase Auth (`resetPasswordForEmail`) | Configuré via SMTP/Resend dans Supabase Auth |

Tous les contenus dynamiques des Edge Functions passent par `escapeHtml()` et `renderStudioEmailHtml()` dans `supabase/functions/_shared/emailTemplates.ts`.

## 2. Configuration Resend (SMTP custom pour Supabase Auth)
Pour que les emails de réinitialisation de mot de passe partent depuis votre domaine officiel :
- **Authentication → Emails → SMTP Settings** :
  - Host : `smtp.resend.com`
  - Port : `465` (SSL) ou `587` (TLS)
  - User : `resend`
  - Password : `<RESEND_API_KEY>`
  - Sender email : `contact@votre-domaine.dz`
  - Sender name : `Studio Photostar`

## 3. Modèle HTML — Réinitialisation de mot de passe (Supabase Auth)
À copier dans **Supabase Dashboard → Authentication → Emails → Reset Password** :

```html
<!doctype html>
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
          <h1 style="margin:0 0 18px;font-size:26px;font-weight:normal;color:#111111;">Réinitialiser votre mot de passe</h1>
          <p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:#222222;">
            Vous avez demandé la réinitialisation du mot de passe de votre espace privé Studio Photostar.
          </p>
          <p style="margin:28px 0;">
            <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#C9A96E;color:#111111;padding:13px 26px;text-decoration:none;font-family:Arial,sans-serif;font-size:12px;font-weight:bold;letter-spacing:0.12em;text-transform:uppercase;border-radius:2px;">
              Définir un nouveau mot de passe
            </a>
          </p>
          <p style="margin:18px 0 0;font-size:12px;line-height:1.5;color:#777777;">
            Si vous n’êtes pas à l’origine de cette demande, ignorez simplement cet email.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>
```

