import { Resend } from 'resend';

const getResendClient = () => {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey || apiKey === 're_placeholder') return null;
    return new Resend(apiKey);
};

const isConfiguredSendGrid = () =>
    Boolean(
        process.env.SENDGRID_API_KEY &&
        process.env.SENDGRID_API_KEY !== 'SG.placeholder' &&
        process.env.SENDGRID_FROM_EMAIL &&
        process.env.SENDGRID_FROM_EMAIL !== 'noreply@placeholder.com'
    );

const sendViaSendGrid = async ({ to, subject, html, text }) => {
    const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${process.env.SENDGRID_API_KEY.trim()}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            personalizations: [{ to: [{ email: to }] }],
            from: {
                email: process.env.SENDGRID_FROM_EMAIL.trim(),
                name: (process.env.SENDGRID_FROM_NAME || 'HairCabello').trim(),
            },
            subject,
            content: [
                ...(text ? [{ type: 'text/plain', value: text }] : []),
                { type: 'text/html', value: html },
            ],
        }),
    });

    if (!response.ok) {
        const errorBody = await response.text().catch(() => '');
        throw new Error(`SendGrid API error (${response.status}): ${errorBody || response.statusText}`);
    }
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
 * Sends an order confirmation email (including shipping address) after successful Stripe checkout.
 * Prefers SendGrid if configured, falls back to Resend, or logs in non-production when neither is configured.
 */
export const sendOrderConfirmationEmail = async (
    to,
    { name, plan, purchaseType, price, hairOption, hairLength, hairType, gifts, shippingAddress }
) => {
    const isProduction = process.env.NODE_ENV === 'production';
    const isOneTime = purchaseType === 'one_time';
    const planLabel = formatPlanLabel(plan);
    const hairLabel = formatHairDescription({ hairOption, hairLength, hairType });
    const priceLabel = typeof price === 'number' ? `$${price.toFixed(2).replace(/\.00$/, '')}` : `$${price || 0}`;
    const portalBase = process.env.FRONTEND_MEMBER_URL || 'https://members.haircabello.com';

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

    const shippingText = shippingAddress?.street
        ? `\nShipping Address:\n${shippingAddress.fullName || name}\n${shippingAddress.street}\n${shippingAddress.city}, ${shippingAddress.state} ${shippingAddress.zip}\nPhone: ${shippingAddress.phone}\n`
        : '';

    const text = `Hi ${name},\n\nThank you for your HairCabello order!\n\nOrder Summary:\n- Package: ${planLabel}\n- Billing: ${isOneTime ? 'One-Time Purchase' : 'Monthly Subscription'}\n- Total: ${priceLabel}${isOneTime ? '' : '/month'}\n- Hair Selection: ${hairLabel}${gifts?.length ? `\n- Selected Crownings: ${gifts.join(', ')}` : ''}${shippingText}\nAccess your Member Portal: ${portalBase}/login\n`;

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
        await sendViaSendGrid({ to, subject, html, text });
        return { sent: true, provider: 'sendgrid' };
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

export default { sendWelcomeEmail, sendOrderConfirmationEmail };
