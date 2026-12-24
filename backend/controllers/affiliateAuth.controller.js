import bcrypt from 'bcryptjs';
import { z } from 'zod';
import Affiliate from '../models/Affiliate.js';
import { getAuthCookieOptions, signAuthToken } from '../middleware/roleAuth.middleware.js';

const signupSchema = z.object({
    name: z.string().min(1, 'Name is required'),
    email: z.string().email('Invalid email'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    paypalEmail: z.string().email('PayPal email is required'),
    zelleInfo: z.union([z.string(), z.literal(''), z.undefined()]).optional(),
});

export const affiliateSignup = async (req, res) => {
    const result = signupSchema.safeParse(req.body);
    if (!result.success) {
        return res.status(400).json({ error: 'Validation failed', details: result.error.flatten().fieldErrors });
    }

    const { name, email, password, paypalEmail, zelleInfo } = result.data;
    const normalizedEmail = email.trim().toLowerCase();

    try {
        const existing = await Affiliate.findOne({ email: normalizedEmail });
        if (existing) {
            return res.status(400).json({ error: 'An account with this email already exists.' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const affiliate = new Affiliate({
            name,
            email: normalizedEmail,
            password: hashedPassword,
            paypalEmail,
            zelleInfo,
        });
        await affiliate.save();

        return res.status(201).json({
            message: 'Account created. Your application is pending admin approval.',
            status: 'pending'
        });
    } catch (err) {
        console.error('[AffiliateSignup] Error:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const affiliateLogin = async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    try {
        const affiliate = await Affiliate.findOne({ email: normalizedEmail });
        if (!affiliate) {
            return res.status(403).json({
                error: 'No registered affiliate account found for this email. Please apply as an affiliate first.'
            });
        }

        const isMatch = await bcrypt.compare(password, affiliate.password);
        if (!isMatch) {
            return res.status(401).json({ error: 'Invalid credentials.' });
        }

        if (affiliate.status !== 'approved') {
            return res.status(403).json({
                error: affiliate.status === 'pending'
                    ? 'Your account is pending approval. Please check back soon.'
                    : 'Your account has been rejected. Please contact support.'
            });
        }

        const token = signAuthToken({
            id: affiliate._id,
            email: affiliate.email,
            role: 'affiliate',
        });

        // Set cookie
        res.cookie('affiliate_token', token, {
            ...getAuthCookieOptions(),
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
        });

        return res.json({
            token,
            affiliate: {
                id: affiliate._id,
                name: affiliate.name,
                email: affiliate.email,
                role: 'affiliate',
                status: affiliate.status,
                referralCode: affiliate.referralCode,
            }
        });
    } catch (err) {
        console.error('[AffiliateLogin] Error:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export default { affiliateSignup, affiliateLogin };
