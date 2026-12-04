import { z } from 'zod';
import Stripe from 'stripe';
import User from '../models/User.js';
import bcrypt from 'bcryptjs';
import { resolveCatalogSelection } from '../config/catalog.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2023-10-16',
});

// Zod validation schema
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
    hairOption: z.enum(['none', 'body_wave_24', 'curly_26', 'straight_22', 'straight_28'], {
        errorMap: () => ({ message: 'Invalid hair option' }),
    }),
    selectedGifts: z.array(z.string()).optional().default([]),
    password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const startSignup = async (req, res) => {
    // 1. Validate request body
    const parseResult = signupSchema.safeParse(req.body);
    if (!parseResult.success) {
        const errors = parseResult.error.flatten().fieldErrors;
        return res.status(400).json({ error: 'Validation failed', details: errors });
    }

    const { fullName, phone, plan, purchaseType, hairOption, selectedGifts, password } = parseResult.data;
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

    // 1.5. Check if user already exists (allow retrying unfinished pending checkouts)
    const existingUser = await User.findOne({ email });
    if (existingUser && existingUser.subscriptionStatus !== 'pending') {
        return res.status(400).json({
            error: 'This email is already registered. Please log in.'
        });
    }

    // 2. Verify Stripe price ID is configured
    if (!selection.priceId) {
        console.error(`Price ID not configured for ${selection.envKey}`);
        return res.status(500).json({ error: `Server configuration error: ${selection.envKey} not found` });
    }

    try {
        // 3. Find or create Stripe customer
        let stripeCustomerId;
        const existingCustomers = await stripe.customers.list({ email, limit: 1 });

        if (existingCustomers.data.length > 0) {
            stripeCustomerId = existingCustomers.data[0].id;
            console.log('Found existing Stripe customer:', stripeCustomerId);
        } else {
            const newCustomer = await stripe.customers.create({
                email,
                name: fullName,
                phone,
            });
            stripeCustomerId = newCustomer.id;
            console.log('Created new Stripe customer:', stripeCustomerId);
        }

        // 4. Save or update preliminary pending user record BEFORE checkout
        console.log("Creating checkout session for:", email);

        const hashedPassword = await bcrypt.hash(password, 10);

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
            existingUser.planPrice = selection.unitAmountCents / 100;
            existingUser.password = hashedPassword;
            existingUser.stripeCustomerId = stripeCustomerId;
            existingUser.subscriptionStatus = 'pending';
            user = await existingUser.save();
            console.log('Updated existing pending user record:', user._id);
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
                planPrice: selection.unitAmountCents / 100,
                password: hashedPassword,
                role: 'member',
                forcePasswordChange: false,
                stripeCustomerId,
                subscriptionStatus: 'pending',
                createdAt: new Date(),
            });

            await user.save();
            console.log('User record saved with pending status:', user._id);
        }

        // 5. Create Stripe Checkout Session
        const sessionParams = {
            mode: selection.stripeMode,
            payment_method_types: ['card'],
            customer: stripeCustomerId,
            line_items: [
                {
                    price: selection.priceId,
                    quantity: 1,
                },
            ],
            success_url: `${process.env.FRONTEND_SIGNUP_URL}/welcome?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${process.env.FRONTEND_SIGNUP_URL}/`,
            metadata: {
                email,
                plan,
                purchaseType: selection.purchaseType,
                hairOption: selection.hairOption,
                userId: user._id.toString(),
                hairLength: selection.hairLength,
                hairType: selection.hairType,
                selectedGifts: selectedGifts.join(', ')
            }
        };

        if (selection.stripeMode === 'payment') {
            sessionParams.payment_intent_data = {
                statement_descriptor_suffix: 'HAIRCABELLO',
            };
        }

        const session = await stripe.checkout.sessions.create(sessionParams);

        console.log('Stripe checkout session created:', session.id);

        // Update user with session ID for tracking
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
