import { z } from 'zod';
import Stripe from 'stripe';
import User from '../models/User.js';
import bcrypt from 'bcryptjs';
import { HAIR_OPTION_KEYS, resolveCatalogSelection } from '../config/catalog.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2023-10-16',
});

const addressSchema = z.object({
    fullName: z.string().trim().min(1, 'Shipping full name is required'),
    street: z.string().trim().min(1, 'Street address is required'),
    city: z.string().trim().min(1, 'City is required'),
    state: z.string().trim().min(1, 'State is required'),
    zip: z.string().trim().min(3, 'ZIP code is required'),
    phone: z.string().trim().refine((val) => {
        const digits = val.replace(/\D/g, '');
        return digits.length >= 10 && digits.length <= 15;
    }, { message: 'Please enter a valid shipping phone number (at least 10 digits)' }),
});

const optionalBillingSchema = z.object({
    fullName: z.string().trim().optional().default(''),
    street: z.string().trim().optional().default(''),
    city: z.string().trim().optional().default(''),
    state: z.string().trim().optional().default(''),
    zip: z.string().trim().optional().default(''),
    phone: z.string().trim().optional().default(''),
}).optional();

const signupSchema = z.object({
    fullName: z.string().trim().min(1, 'Full name is required'),
    email: z.string().trim().email('Invalid email address'),
    phone: z.string().trim().refine((val) => {
        const digits = val.replace(/\D/g, '');
        return digits.length >= 10 && digits.length <= 15;
    }, { message: 'Please enter a valid phone number (at least 10 digits)' }),
    plan: z.enum(['crown_care', 'lovely', 'premium', 'signature'], {
        errorMap: () => ({ message: 'Plan must be crown_care, lovely, premium, or signature' }),
    }),
    purchaseType: z.enum(['monthly', 'one_time']).optional().default('monthly'),
    hairOption: z.enum(['none', ...HAIR_OPTION_KEYS], {
        errorMap: () => ({ message: 'Invalid hair option' }),
    }),
    selectedGifts: z.array(z.string()).optional().default([]),
    shippingAddress: addressSchema,
    billingAddress: optionalBillingSchema,
    password: z.string().min(8, 'Password must be at least 8 characters'),
});

const matchesExpectedStripePrice = (price, selection) => {
    if (!price || !price.active) return false;
    const expectedInterval = selection.stripeMode === 'subscription' ? 'month' : null;
    const actualInterval = price.recurring?.interval || null;
    return price.unit_amount === selection.unitAmountCents && actualInterval === expectedInterval;
};

/**
 * Resolves the active Stripe Price ID by lookup_key first, falling back to process.env[envKey],
 * and verifies that the price is active and matches the current catalog amount.
 */
async function resolveActiveStripePriceId(selection) {
    if (selection.lookupKey) {
        const byLookup = await stripe.prices.list({
            lookup_keys: [selection.lookupKey],
            active: true,
            limit: 1,
        });
        const lookupPrice = byLookup.data[0];
        if (matchesExpectedStripePrice(lookupPrice, selection)) {
            return lookupPrice.id;
        }
    }

    if (selection.priceId) {
        try {
            const envPrice = await stripe.prices.retrieve(selection.priceId);
            if (matchesExpectedStripePrice(envPrice, selection)) {
                return envPrice.id;
            }
        } catch (err) {
            console.warn(`Env price lookup failed for ${selection.envKey}:`, err.message);
        }
    }

    return null;
}

export const startSignup = async (req, res) => {
    // 1. Validate request body
    const parseResult = signupSchema.safeParse(req.body);
    if (!parseResult.success) {
        const errors = parseResult.error.flatten().fieldErrors;
        return res.status(400).json({ error: 'Validation failed', details: errors });
    }

    const {
        fullName,
        phone,
        plan,
        purchaseType,
        hairOption,
        selectedGifts,
        shippingAddress,
        billingAddress,
        password,
    } = parseResult.data;
    const email = parseResult.data.email.trim().toLowerCase();

    // 1.2 Resolve catalog selection & validate gift limits
    const selection = resolveCatalogSelection({ plan, hairOption, purchaseType });
    if (selection.error) {
        return res.status(400).json({ error: selection.error });
    }

    if (selectedGifts.length > selection.giftLimit) {
        return res.status(400).json({
            error: 'Validation failed',
            details: { selectedGifts: [`The ${selection.pkg.name} plan only allows up to ${selection.giftLimit} gift(s).`] },
        });
    }

    // 1.5 Check if user already exists (allow retrying unfinished pending checkouts)
    const existingUser = await User.findOne({ email });
    if (existingUser && existingUser.subscriptionStatus !== 'pending') {
        return res.status(400).json({
            error: 'This email is already registered. Please log in.'
        });
    }

    try {
        // 2. Resolve active Stripe Price ID matching current catalog price
        const activePriceId = await resolveActiveStripePriceId(selection);
        if (!activePriceId) {
            console.error(`Active Stripe Price ID not found for ${selection.lookupKey} (${selection.envKey})`);
            return res.status(500).json({
                error: `Server configuration error: active Stripe price not found for ${selection.lookupKey}`,
            });
        }

        // 3. Find or create/update Stripe customer with shipping details
        const customerAddressPayload = {
            shipping: {
                name: shippingAddress.fullName,
                phone: shippingAddress.phone,
                address: {
                    line1: shippingAddress.street,
                    city: shippingAddress.city,
                    state: shippingAddress.state,
                    postal_code: shippingAddress.zip,
                    country: 'US',
                },
            },
            ...(billingAddress?.street
                ? {
                    address: {
                        line1: billingAddress.street,
                        city: billingAddress.city,
                        state: billingAddress.state,
                        postal_code: billingAddress.zip,
                        country: 'US',
                    },
                }
                : {}),
        };

        let stripeCustomerId;
        const existingCustomers = await stripe.customers.list({ email, limit: 1 });

        if (existingCustomers.data.length > 0) {
            stripeCustomerId = existingCustomers.data[0].id;
            await stripe.customers.update(stripeCustomerId, {
                name: fullName,
                phone,
                ...customerAddressPayload,
            });
        } else {
            const newCustomer = await stripe.customers.create({
                email,
                name: fullName,
                phone,
                ...customerAddressPayload,
            });
            stripeCustomerId = newCustomer.id;
        }

        // 4. Save or update preliminary pending user record BEFORE checkout
        const hashedPassword = await bcrypt.hash(password, 10);
        const normalizedBilling = billingAddress?.street ? billingAddress : undefined;

        let user;
        if (existingUser) {
            existingUser.fullName = fullName;
            existingUser.phone = phone;
            existingUser.plan = plan;
            existingUser.purchaseType = selection.purchaseType;
            existingUser.hairOption = selection.hairOption;
            existingUser.hairLength = selection.hairLength;
            existingUser.hairType = selection.hairType;
            existingUser.selectedGifts = selectedGifts;
            existingUser.shippingAddress = shippingAddress;
            existingUser.billingAddress = normalizedBilling;
            existingUser.planPrice = selection.unitAmountCents / 100;
            existingUser.password = hashedPassword;
            existingUser.stripeCustomerId = stripeCustomerId;
            existingUser.subscriptionStatus = 'pending';
            existingUser.confirmationEmailSent = false;
            user = await existingUser.save();
        } else {
            user = new User({
                fullName,
                email,
                phone,
                plan,
                purchaseType: selection.purchaseType,
                hairOption: selection.hairOption,
                hairLength: selection.hairLength,
                hairType: selection.hairType,
                selectedGifts,
                shippingAddress,
                billingAddress: normalizedBilling,
                planPrice: selection.unitAmountCents / 100,
                password: hashedPassword,
                role: 'member',
                forcePasswordChange: false,
                stripeCustomerId,
                subscriptionStatus: 'pending',
                confirmationEmailSent: false,
                createdAt: new Date(),
            });

            await user.save();
        }

        // 5. Create Stripe Checkout Session
        const shippingSummary = `${shippingAddress.fullName}, ${shippingAddress.street}, ${shippingAddress.city}, ${shippingAddress.state} ${shippingAddress.zip}, ${shippingAddress.phone}`;
        const sessionParams = {
            mode: selection.stripeMode,
            payment_method_types: ['card'],
            customer: stripeCustomerId,
            line_items: [
                {
                    price: activePriceId,
                    quantity: 1,
                },
            ],
            success_url: `${process.env.FRONTEND_SIGNUP_URL}/welcome?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${process.env.FRONTEND_SIGNUP_URL}/bundles`,
            metadata: {
                email,
                plan,
                purchaseType: selection.purchaseType,
                hairOption: selection.hairOption,
                userId: user._id.toString(),
                hairLength: selection.hairLength,
                hairType: selection.hairType,
                selectedGifts: selectedGifts.join(', '),
                shippingSummary: shippingSummary.slice(0, 500),
            }
        };

        if (selection.stripeMode === 'payment') {
            sessionParams.payment_intent_data = {
                statement_descriptor_suffix: 'HAIRCABELLO',
            };
        }

        const session = await stripe.checkout.sessions.create(sessionParams);

        user.stripeSessionId = session.id;
        await user.save();

        // 6. Return checkout URL
        return res.status(200).json({ url: session.url });

    } catch (error) {
        console.error('Stripe session creation failed:', error);
        return res.status(500).json({ error: 'Stripe session creation failed' });
    }
};

export default { startSignup };
