export const EMAIL_SUBJECT = 'Merry Christmas and a big thank you from Grab Talent';

const LOGO = 'https://media.base44.com/images/public/697f3da7f123570707b055b1/112fe95a6_logo2.jpg';

// Standalone, inline-styled HTML email — opens correctly in Outlook and every other mail client.
export function buildChristmasEmailHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${EMAIL_SUBJECT}</title>
</head>
<body style="margin:0;padding:0;background-color:#fcfcfd;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#fcfcfd;">
  <tr>
    <td align="center" style="padding:24px 12px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background-color:#ffffff;border-radius:6px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">

        <!-- Header band -->
        <tr>
          <td style="background-color:#71717a;padding:22px 36px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="padding-right:14px;">
                  <img src="${LOGO}" alt="Grab Talent" width="48" height="48" style="display:block;width:48px;height:48px;border-radius:6px;" />
                </td>
                <td style="color:#ffffff;font-size:18px;font-weight:bold;letter-spacing:0.5px;font-family:Arial,Helvetica,sans-serif;">GRAB TALENT</td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Headline -->
        <tr>
          <td style="padding:40px 36px 0 36px;">
            <h1 style="margin:0 0 10px 0;color:#3f3f46;font-size:30px;line-height:1.15;font-weight:bold;font-family:Arial,Helvetica,sans-serif;">Merry Christmas from Grab Talent</h1>
            <p style="margin:0;color:#71717a;font-size:16px;line-height:1.65;font-family:Arial,Helvetica,sans-serif;">A big welcome and thank you from all of us. Here is a quick festive update on where we are heading.</p>
          </td>
        </tr>

        <!-- Letter -->
        <tr>
          <td style="padding:24px 36px 0 36px;color:#71717a;font-size:15px;line-height:1.65;font-family:Arial,Helvetica,sans-serif;">
            <p style="margin:0 0 14px 0;">Hello everyone,</p>
            <p style="margin:0 0 14px 0;">We just wanted to send a quick Christmas message to all our talent and talent grabbers.</p>
            <p style="margin:0 0 14px 0;">We are slowly pushing our marketing out to venues such as pubs, bars and clubs, as well as everyday people looking to hire you for events, so hopefully more bookings will be coming in for everyone soon.</p>
            <p style="margin:0;">We are still growing our talent database, aiming to cover all the areas we advertise, and slowly but surely we are getting there. If you know anyone in the talent industry who may be struggling to find consistent work, please point them in our direction.</p>
          </td>
        </tr>

        <!-- Talent Connect -->
        <tr>
          <td style="padding:26px 36px 0 36px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f4f5;border-radius:6px;">
              <tr>
                <td style="padding:26px 28px;font-family:Arial,Helvetica,sans-serif;">
                  <p style="margin:0 0 8px 0;color:#3f3f46;font-size:18px;font-weight:bold;">Talent Connect</p>
                  <p style="margin:0 0 18px 0;color:#71717a;font-size:15px;line-height:1.65;">If you have not checked out our new Talent Connect section yet, please do. It is a space where you can connect with other people in your industry and find the missing link for your act, such as a band looking for a singer or a guitarist.</p>
                  <a href="https://grabtalent.co.uk/TalentNetwork" style="display:inline-block;background-color:#71717a;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;padding:14px 28px;border-radius:6px;font-family:Arial,Helvetica,sans-serif;">Explore Talent Connect</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Tips -->
        <tr>
          <td style="padding:26px 36px 0 36px;color:#71717a;font-size:15px;line-height:1.65;font-family:Arial,Helvetica,sans-serif;">
            <p style="margin:0 0 8px 0;color:#3f3f46;font-size:18px;font-weight:bold;">Tag us and get seen</p>
            <p style="margin:0 0 18px 0;">When you want to get bookings through us, please make sure you are tagging us on Instagram and TikTok so we can repost your work.</p>
            <p style="margin:0 0 8px 0;color:#3f3f46;font-size:18px;font-weight:bold;">Ask for your ratings</p>
            <p style="margin:0;">Once you have finished an event, be sure to ask for your ratings. These show on your account from your very first booking, and the higher your rating, the better you look.</p>
          </td>
        </tr>

        <!-- Sign off -->
        <tr>
          <td style="padding:28px 36px 40px 36px;color:#71717a;font-size:16px;line-height:1.65;font-family:Arial,Helvetica,sans-serif;">
            <p style="margin:0 0 14px 0;">We just want to say have a wonderful Christmas and New Year, and let's hope 2027 has a lot to offer us all.</p>
            <p style="margin:0 0 4px 0;">Much love,</p>
            <p style="margin:0;color:#3f3f46;font-weight:bold;">Grab Talent</p>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background-color:#71717a;padding:24px 36px;text-align:center;font-family:Arial,Helvetica,sans-serif;">
            <p style="margin:0 0 8px 0;color:#ffffff;font-size:13px;">Grab Talent, connecting talent with the people who need them.</p>
            <p style="margin:0;color:#ffffff;font-size:12px;"><a href="https://grabtalent.co.uk" style="color:#ffffff;text-decoration:underline;">grabtalent.co.uk</a></p>
          </td>
        </tr>

      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

// A ready-to-open Outlook message file (.eml) with the HTML body inside.
export function buildEml({ to = '', from = '', subject = EMAIL_SUBJECT } = {}) {
  return [
    `To: ${to}`,
    from ? `From: ${from}` : null,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset="utf-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    buildChristmasEmailHtml(),
  ].filter(line => line !== null).join('\r\n');
}