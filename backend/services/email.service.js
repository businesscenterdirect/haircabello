import { Resend } from 'resend';

const getResendClient = () => {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey || apiKey === 're_placeholder') return null;
    return new Resend(apiKey);
};

const isConfiguredSendGridKey = (key) =>
    Boolean(key && key !== 'SG.placeholder' && key.trim().length > 0);

const isConfiguredTemplateId = (id) =>
    Boolean(id && id !== 'd-placeholder' && id.trim().length > 0);

/**
 * Sends an email via SendGrid v3 Mail Send API.
 * Supports either a Dynamic Template (templateId + dynamicTemplateData) or raw subject/html/text.
 */
export const sendViaSendGrid = async ({
    to,
    subject,
    html,
    text,
    templateId,
    dynamicTemplateData,
}) => {
    const apiKey = process.env.SENDGRID_API_KEY;
    const fromEmail = process.env.SENDGRID_FROM_EMAIL;
    const fromName = process.env.SENDGRID_FROM_NAME || 'HairCabello';

    if (!isConfiguredSendGridKey(apiKey) || !fromEmail || fromEmail === 'noreply@placeholder.com') {
        if (process.env.NODE_ENV === 'production') {
            throw new Error('SendGrid is not configured (missing SENDGRID_API_KEY or SENDGRID_FROM_EMAIL).');
        }
        console.warn('[EmailService][DEV MOCK] SendGrid credentials not set. Email would be sent to:', to);
        if (dynamicTemplateData?.otp) {
            console.log(`[EmailService][DEV MOCK] Password Reset OTP for ${to}: ${dynamicTemplateData.otp}`);
        }
        return { mocked: true, provider: 'sendgrid-dev-mock' };
    }

    const personalization = {
        to: [{ email: to }],
    };
    if (isConfiguredTemplateId(templateId)) {
        personalization.dynamic_template_data = dynamicTemplateData || {};
    }

    const payload = {
        personalizations: [personalization],
        from: {
            email: fromEmail.trim(),
            name: fromName.trim(),
        },
        ...(isConfiguredTemplateId(templateId)
            ? { template_id: templateId.trim() }
            : {
                subject,
                content: [
                    ...(text ? [{ type: 'text/plain', value: text }] : []),
                    { type: 'text/html', value: html },
                ],
            }),
    };

    const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${apiKey.trim()}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        const errorBody = await response.text().catch(() => '');
        throw new Error(`SendGrid API error (${response.status}): ${errorBody || response.statusText}`);
    }

    return {
        sent: true,
        provider: 'sendgrid',
        messageId: response.headers.get('x-message-id') || null,
    };
};

/**
 * Sends a 6-digit password reset OTP email to a member via SendGrid.
 */
export const sendPasswordResetOtpEmail = async (to, { name, otp, expiresInMinutes = 10 }) => {
    const firstName = (name || 'there').trim().split(' ')[0];
    const templateId = process.env.SENDGRID_OTP_TEMPLATE_ID;

    const text = `Hi ${firstName},\n\nYour HairCabello password reset code is: ${otp}\n\nThis code expires in ${expiresInMinutes} minutes. If you did not request a password reset, you can safely ignore this email.`;

    const html = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #334155; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
            <div style="background-color: #2563eb; padding: 32px; text-align: center;">
                <h1 style="color: #ffffff; margin: 0; font-style: italic; font-weight: 900; font-size: 26px;">HairCabello</h1>
            </div>
            <div style="padding: 36px 32px;">
                <h2 style="color: #0f172a; margin-top: 0; font-size: 20px;">Password Reset Code</h2>
                <p style="line-height: 1.6; margin: 12px 0;">Hi ${firstName},</p>
                <p style="line-height: 1.6; margin: 12px 0;">Use the one-time verification code below to reset your HairCabello Member Portal password:</p>
                <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; text-align: center; margin: 24px 0;">
                    <span style="font-size: 32px; font-weight: 900; letter-spacing: 0.35em; color: #2563eb; font-family: monospace;">${otp}</span>
                </div>
                <p style="font-size: 13px; color: #64748b; line-height: 1.6;">This code expires in <strong>${expiresInMinutes} minutes</strong>. If you did not request a password reset, you can safely ignore this email.</p>
                <p style="margin-top: 32px; font-size: 12px; color: #94a3b8; text-align: center;">
                    &copy; ${new Date().getFullYear()} HairCabello International. All rights reserved.
                </p>
            </div>
        </div>
    `;

    return sendViaSendGrid({
        to,
        subject: 'Your HairCabello Password Reset Code',
        text,
        html,
        templateId,
        dynamicTemplateData: {
            name: firstName,
            otp,
            expiresInMinutes,
            appName: 'HairCabello',
        },
    });
};

export const sendWelcomeEmail = async (to, { name, password, plan, price, hairLength, hairType, gifts }) => {
    const isProduction = process.env.NODE_ENV === 'production';

    const giftsList = gifts?.length > 0
        ? `<p style="margin: 5px 0;"><strong>Gifts:</strong> ${gifts.join(', ')}</p>`
        : '';

    const html = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #334155;">
            <div style="background-color: #2563eb; padding: 40px; text-align: center; border-radius: 20px 20px 0 0;">
                <h1 style="color: #ffffff; margin: 0; font-style: italic; font-weight: 900;">HairCabello</h1>
            </div>
            <div style="padding: 40px; border: 1px solid #e2e8f0; border-top: 0; border-radius: 0 0 20px 20px; background-color: #ffffff;">
                <h2 style="color: #1e293b;">Welcome to the Family, ${name}!</h2>
                <p>Your HairCabello subscription is active. Your first bundle is being prepared for shipment.</p>

                <div style="background-color: #f8fafc; padding: 25px; border-radius: 15px; margin: 30px 0; border: 1px solid #f1f5f9;">
                    <h3 style="margin-top: 0; font-size: 14px; text-transform: uppercase; letter-spacing: 0.1em; color: #94a3b8;">Order Summary</h3>
                    <p style="margin: 5px 0;"><strong>Plan:</strong> ${plan.toUpperCase()} Bundle</p>
                    <p style="margin: 5px 0;"><strong>Monthly Price:</strong> $${price}</p>
                    <p style="margin: 5px 0;"><strong>Hair selection:</strong> ${hairLength}" ${hairType.replace('-', ' ')}</p>
                    ${giftsList}
                </div>

                <div style="background-color: #eef2ff; padding: 25px; border-radius: 15px; border-left: 4px solid #2563eb;">
                    <h3 style="margin-top: 0; font-size: 14px; text-transform: uppercase;">Your Portal Credentials</h3>
                    <p style="margin: 5px 0;"><strong>Login:</strong> ${to}</p>
                    <p style="margin: 5px 0;"><strong>Password:</strong> ${password}</p>
                    <p style="font-size: 12px; color: #64748b; margin-top: 10px;">For security, please change your password after logging in.</p>
                </div>

                <div style="text-align: center; margin-top: 40px;">
                    <a href="${process.env.FRONTEND_MEMBER_URL}/login" style="background-color: #0f172a; color: #ffffff; padding: 16px 32px; border-radius: 12px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block;">
                        GO TO MEMBER PORTAL
                    </a>
                </div>

                <p style="margin-top: 40px; font-size: 12px; color: #94a3b8; text-align: center;">
                    &copy; ${new Date().getFullYear()} HairCabello International. All rights reserved.
                </p>
            </div>
        </div>
    `;

    try {
        const resend = getResendClient();
        if (!resend) {
            console.warn('RESEND_API_KEY not configured; skipping welcome email.');
            return;
        }
        await resend.emails.send({
            from: process.env.EMAIL_FROM || 'HairCabello <onboarding@resend.dev>',
            to: isProduction ? to : 'delivered@resend.dev',
            subject: isProduction
                ? 'Your HairCabello Bundle is being prepared!'
                : '[DEV] Your HairCabello Bundle is being prepared!',
            html,
        });
    } catch (error) {
        console.error('Failed to send welcome email:', error);
    }
};

export default { sendWelcomeEmail, sendPasswordResetOtpEmail, sendViaSendGrid };
