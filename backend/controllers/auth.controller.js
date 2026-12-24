import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { getAuthCookieOptions, signAuthToken } from '../middleware/roleAuth.middleware.js';

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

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

export default { register, login, updatePassword };
