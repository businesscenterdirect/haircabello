import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import User from '../models/User.js';
import { getAuthCookieOptions, signAuthToken } from '../middleware/roleAuth.middleware.js';
import { sendPasswordResetOtpEmail } from '../services/email.service.js';

const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const MAX_OTP_ATTEMPTS = 5;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const hashOtp = (otp) =>
    crypto.createHash('sha256').update(String(otp).trim()).digest('hex');

const constantTimeEqualHex = (hexA, hexB) => {
    if (!hexA || !hexB || hexA.length !== hexB.length) return false;
    return crypto.timingSafeEqual(Buffer.from(hexA, 'hex'), Buffer.from(hexB, 'hex'));
};

/**
 * Verifies a submitted 6-digit password reset OTP against the user record
 * while enforcing expiry and maximum attempt limits.
 */
const verifyStoredOtp = async (user, rawOtp) => {
    const otp = String(rawOtp || '').trim();
    if (!/^\d{6}$/.test(otp)) {
        return { valid: false, error: 'Please enter the 6-digit verification code.' };
    }

    if (
        !user ||
        !user.passwordResetToken ||
        !user.passwordResetExpires ||
        user.passwordResetExpires <= new Date()
    ) {
        return { valid: false, error: 'Verification code is invalid or has expired.' };
    }

    if ((user.passwordResetAttempts || 0) >= MAX_OTP_ATTEMPTS) {
        user.passwordResetToken = undefined;
        user.passwordResetExpires = undefined;
        await user.save({ validateModifiedOnly: true });
        return { valid: false, error: 'Too many invalid attempts. Please request a new code.' };
    }

    const expectedHash = user.passwordResetToken;
    const submittedHash = hashOtp(otp);

    if (!constantTimeEqualHex(submittedHash, expectedHash)) {
        user.passwordResetAttempts = (user.passwordResetAttempts || 0) + 1;
        if (user.passwordResetAttempts >= MAX_OTP_ATTEMPTS) {
            user.passwordResetToken = undefined;
            user.passwordResetExpires = undefined;
        }
        await user.save({ validateModifiedOnly: true });
        return { valid: false, error: 'Verification code is invalid or has expired.' };
    }

    return { valid: true };
};

export const register = async (req, res) => {
    return res.status(403).json({
        error: 'Direct registration is disabled. Please sign up through subscription checkout.'
    });
};

export const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        const normalizedEmail = normalizeEmail(email);

        if (!normalizedEmail || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }

        const user = await User.findOne({ email: normalizedEmail });

        if (!user || !user.password) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        // Prevent non-member login through member portal
        if (user.role !== 'member') {
            return res.status(403).json({
                error: 'Access denied. Admin users must use the admin portal.'
            });
        }

        // Prevent login if subscription is not active
        if (user.subscriptionStatus !== 'active') {
            const message = user.subscriptionStatus === 'canceled'
                ? 'Your subscription is canceled.'
                : 'Please complete your payment to activate your account.';
            return res.status(403).json({ error: message });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const token = signAuthToken({ id: user._id, email: user.email, role: 'member' });

        // Set cookie (kept for desktop browsers alongside Bearer token for mobile Safari)
        res.cookie('token', token, {
            ...getAuthCookieOptions(),
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
        });

        res.json({
            token,
            user: {
                id: user._id,
                email: user.email,
                fullName: user.fullName,
                role: 'member',
                forcePasswordChange: user.forcePasswordChange
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const updatePassword = async (req, res) => {
    try {
        const { newPassword } = req.body;
        if (!newPassword || newPassword.length < 8) {
            return res.status(400).json({ error: 'Password must be at least 8 characters long' });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await User.findOneAndUpdate(
            { _id: req.user.id, role: 'member' },
            {
                password: hashedPassword,
                forcePasswordChange: false
            }
        );

        res.json({ message: 'Password updated successfully' });
    } catch (error) {
        console.error('Update password error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const forgotPassword = async (req, res) => {
    const normalizedEmail = normalizeEmail(req.body?.email);
    if (!EMAIL_REGEX.test(normalizedEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const genericSuccessMessage = 'If an account exists for that email, a 6-digit reset code has been sent.';

    try {
        const user = await User.findOne({ email: normalizedEmail, role: 'member' });
        if (!user) {
            return res.json({ message: genericSuccessMessage });
        }

        const otp = crypto.randomInt(100000, 1000000).toString();
        user.passwordResetToken = hashOtp(otp);
        user.passwordResetExpires = new Date(Date.now() + OTP_EXPIRY_MS);
        user.passwordResetAttempts = 0;
        await user.save({ validateModifiedOnly: true });

        try {
            await sendPasswordResetOtpEmail(user.email, {
                name: user.fullName,
                otp,
                expiresInMinutes: 10,
            });
        } catch (emailErr) {
            // Roll back reset token so no unusable OTP stays active if delivery failed
            user.passwordResetToken = undefined;
            user.passwordResetExpires = undefined;
            user.passwordResetAttempts = 0;
            await user.save({ validateModifiedOnly: true });
            console.error('Forgot password email send failed:', emailErr);
            return res.status(500).json({ error: 'Unable to send reset code right now. Please try again later.' });
        }

        return res.json({ message: genericSuccessMessage });
    } catch (error) {
        console.error('Forgot password error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const verifyResetOtp = async (req, res) => {
    try {
        const normalizedEmail = normalizeEmail(req.body?.email);
        const otp = String(req.body?.otp || '').trim();

        if (!EMAIL_REGEX.test(normalizedEmail)) {
            return res.status(400).json({ error: 'Please enter a valid email address.' });
        }

        const user = await User.findOne({ email: normalizedEmail, role: 'member' });
        const check = await verifyStoredOtp(user, otp);
        if (!check.valid) {
            return res.status(400).json({ error: check.error });
        }

        return res.json({ valid: true, message: 'Verification code confirmed.' });
    } catch (error) {
        console.error('Verify reset OTP error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const resetPassword = async (req, res) => {
    try {
        const normalizedEmail = normalizeEmail(req.body?.email);
        const otp = String(req.body?.otp || '').trim();
        const newPassword = String(req.body?.newPassword || '');

        if (!EMAIL_REGEX.test(normalizedEmail)) {
            return res.status(400).json({ error: 'Please enter a valid email address.' });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        }

        const user = await User.findOne({ email: normalizedEmail, role: 'member' });
        const check = await verifyStoredOtp(user, otp);
        if (!check.valid) {
            return res.status(400).json({ error: check.error });
        }

        user.password = await bcrypt.hash(newPassword, 10);
        user.forcePasswordChange = false;
        user.passwordResetToken = undefined;
        user.passwordResetExpires = undefined;
        user.passwordResetAttempts = 0;
        await user.save({ validateModifiedOnly: true });

        return res.json({ message: 'Password reset successfully. You can now sign in.' });
    } catch (error) {
        console.error('Reset password error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export default {
    register,
    login,
    updatePassword,
    forgotPassword,
    verifyResetOtp,
    resetPassword,
};
