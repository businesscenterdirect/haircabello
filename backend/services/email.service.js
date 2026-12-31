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

const isConfiguredSendGrid = () =>
    Boolean(
        isConfiguredSendGridKey(process.env.SENDGRID_API_KEY) &&
        process.env.SENDGRID_FROM_EMAIL &&
        process.env.SENDGRID_FROM_EMAIL !== 'noreply@placeholder.com'
    );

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

const formatHairDescription = ({ hairOption, hairLength, hairType }) => {
    if (hairOption === 'none' || hairLength === 'none' || hairType === 'none') {
        return 'Accessories Only (No Hair)';
    }
    if (hairLength && hairType) {
        return `${hairLength}" ${String(hairType).replace(/-/g, ' ')}`;
    }
    return 'Not selected';
};

const formatPlanLabel = (plan) => {
    if (!plan) return 'HairCabello';
    return String(plan)
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
};

/**
 * Formats the expected 2–4 week (14–28 day) delivery window for confirmation emails.
 */
export const formatExpectedDelivery = ({ purchaseType = 'monthly', orderDate } = {}) => {
    const parsed = orderDate ? new Date(orderDate) : new Date();
    const baseDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed;

    const start = new Date(baseDate);
    start.setDate(start.getDate() + 14);
    const end = new Date(baseDate);
    end.setDate(end.getDate() + 28);

    const formatShortDate = (d) =>
        d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    const rangeText = `${formatShortDate(start)} – ${formatShortDate(end)}`;
    const isOneTime = purchaseType === 'one_time';

    return {
        rangeText,
        primaryLine: isOneTime
            ? `Estimated delivery: ${rangeText} (2–4 weeks)`
            : `First box arrives: ${rangeText} (2–4 weeks)`,
        scheduleNote: isOneTime
            ? 'Arrives in 2–4 weeks. Tracking is emailed with every shipment.'
            : 'Then every month, right on schedule. Tracking is emailed with every shipment.',
    };
};

/**
 * Sends an order confirmation email (including shipping address) after successful Stripe checkout.
 * Prefers SendGrid if configured, falls back to Resend, or logs in non-production when neither is configured.
 */
export const sendOrderConfirmationEmail = async (
    to,
    { name, plan, purchaseType, price, hairOption, hairLength, hairType, gifts, shippingAddress, orderDate }
) => {
    const isProduction = process.env.NODE_ENV === 'production';
    const isOneTime = purchaseType === 'one_time';
    const planLabel = formatPlanLabel(plan);
    const hairLabel = formatHairDescription({ hairOption, hairLength, hairType });
    const priceLabel = typeof price === 'number' ? `$${price.toFixed(2).replace(/\.00$/, '')}` : `$${price || 0}`;
    const portalBase = process.env.FRONTEND_MEMBER_URL || 'https://members.haircabello.com';
    const delivery = formatExpectedDelivery({ purchaseType, orderDate });

    const giftsHtml = gifts?.length > 0
        ? `<p style="margin: 6px 0;"><strong>Selected Crownings:</strong> ${gifts.join(', ')}</p>`
        : '';

    const shippingHtml = shippingAddress?.street
        ? `
            <div style="background-color: #f8fafc; padding: 20px; border-radius: 12px; margin: 20px 0; border: 1px solid #e2e8f0;">
                <h3 style="margin-top: 0; font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b;">Shipping Address</h3>
                <p style="margin: 4px 0; color: #0f172a; font-weight: 600;">${shippingAddress.fullName || name}</p>
                <p style="margin: 4px 0;">${shippingAddress.street}</p>
                <p style="margin: 4px 0;">${shippingAddress.city}, ${shippingAddress.state} ${shippingAddress.zip}</p>
                <p style="margin: 4px 0; color: #64748b;">Phone: ${shippingAddress.phone}</p>
            </div>
        `
        : '';

    const expectedDeliveryHtml = `
        <div style="background-color: #f8fafc; padding: 20px; border-radius: 12px; margin: 20px 0; border: 1px solid #e2e8f0;">
            <h3 style="margin-top: 0; font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b;">Expected Delivery</h3>
            <p style="margin: 4px 0; color: #0f172a; font-weight: 600;">${delivery.primaryLine}</p>
            <p style="margin: 4px 0; color: #475569; font-size: 14px;">${delivery.scheduleNote}</p>
        </div>
    `;

    const shippingText = shippingAddress?.street
        ? `\nShipping Address:\n${shippingAddress.fullName || name}\n${shippingAddress.street}\n${shippingAddress.city}, ${shippingAddress.state} ${shippingAddress.zip}\nPhone: ${shippingAddress.phone}\n`
        : '';

    const expectedDeliveryText = `\nExpected Delivery:\n${delivery.primaryLine}\n${delivery.scheduleNote}\n`;

    const text = `Hi ${name},\n\nThank you for your HairCabello order!\n\nOrder Summary:\n- Package: ${planLabel}\n- Billing: ${isOneTime ? 'One-Time Purchase' : 'Monthly Subscription'}\n- Total: ${priceLabel}${isOneTime ? '' : '/month'}\n- Hair Selection: ${hairLabel}${gifts?.length ? `\n- Selected Crownings: ${gifts.join(', ')}` : ''}${shippingText}${expectedDeliveryText}\nAccess your Member Portal: ${portalBase}/login\n`;

    const html = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; color: #334155;">
            <div style="background-color: #2563eb; padding: 36px; text-align: center; border-radius: 20px 20px 0 0;">
                <h1 style="color: #ffffff; margin: 0; font-style: italic; font-weight: 900;">HairCabello</h1>
            </div>
            <div style="padding: 36px; border: 1px solid #e2e8f0; border-top: 0; border-radius: 0 0 20px 20px; background-color: #ffffff;">
                <h2 style="color: #1e293b; margin-top: 0;">Thank you for your order, ${name}!</h2>
                <p>Your HairCabello ${isOneTime ? 'order' : 'subscription'} is confirmed and being prepared for shipment.</p>

                <div style="background-color: #f8fafc; padding: 20px; border-radius: 12px; margin: 24px 0; border: 1px solid #e2e8f0;">
                    <h3 style="margin-top: 0; font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b;">Order Summary</h3>
                    <p style="margin: 6px 0;"><strong>Package:</strong> ${planLabel}</p>
                    <p style="margin: 6px 0;"><strong>Billing:</strong> ${isOneTime ? 'One-Time Purchase' : 'Monthly Subscription'}</p>
                    <p style="margin: 6px 0;"><strong>Total:</strong> ${priceLabel}${isOneTime ? '' : '/month'}</p>
                    <p style="margin: 6px 0;"><strong>Hair Selection:</strong> ${hairLabel}</p>
                    ${giftsHtml}
                </div>

                ${shippingHtml}

                ${expectedDeliveryHtml}

                <div style="text-align: center; margin-top: 32px;">
                    <a href="${portalBase}/login" style="background-color: #0f172a; color: #ffffff; padding: 14px 28px; border-radius: 12px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block;">
                        GO TO MEMBER PORTAL
                    </a>
                </div>

                <p style="margin-top: 36px; font-size: 12px; color: #94a3b8; text-align: center;">
                    &copy; ${new Date().getFullYear()} HairCabello International. All rights reserved.
                </p>
            </div>
        </div>
    `;

    const subject = isProduction
        ? 'Your HairCabello Order Confirmation'
        : '[DEV] Your HairCabello Order Confirmation';

    if (isConfiguredSendGrid()) {
        return sendViaSendGrid({ to, subject, html, text });
    }

    const resend = getResendClient();
    if (resend) {
        const rawFrom = process.env.EMAIL_FROM || 'onboarding@resend.dev';
        const from = rawFrom.includes('<') ? rawFrom : `HairCabello <${rawFrom}>`;
        const { error } = await resend.emails.send({
            from,
            to: isProduction ? to : 'delivered@resend.dev',
            subject,
            html,
        });
        if (error) {
            throw new Error(error.message || 'Resend delivery error');
        }
        return { sent: true, provider: 'resend' };
    }

    if (isProduction) {
        throw new Error('No email provider configured (SENDGRID_API_KEY or RESEND_API_KEY).');
    }

    console.log(`[EmailService][DEV MOCK] Order confirmation for ${to} | Shipping: ${shippingAddress?.street || 'N/A'}`);
    return { mocked: true, provider: 'dev-mock' };
};

export const sendWelcomeEmail = async (to, { name, password, plan, price, hairLength, hairType, gifts, shippingAddress }) => {
    return sendOrderConfirmationEmail(to, {
        name,
        plan,
        purchaseType: 'monthly',
        price,
        hairOption: hairLength === 'none' ? 'none' : undefined,
        hairLength,
        hairType,
        gifts,
        shippingAddress,
    });
};

export default {
    sendWelcomeEmail,
    sendOrderConfirmationEmail,
    sendPasswordResetOtpEmail,
    sendViaSendGrid,
};
