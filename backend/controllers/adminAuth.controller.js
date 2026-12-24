import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { getAuthCookieOptions, signAuthToken } from '../middleware/roleAuth.middleware.js';

export const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        const normalizedEmail = String(email || '').trim().toLowerCase();

        if (!normalizedEmail || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }

        // 1. Find user by normalized email
        const user = await User.findOne({ email: normalizedEmail });

        if (!user || !user.password) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        // 2. Verify role is admin
        if (user.role !== 'admin') {
            return res.status(403).json({ error: 'Access denied. Administrator privileges required.' });
        }

        // 3. Compare password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        // 4. Generate JWT token with role
        const token = signAuthToken({ id: user._id, email: user.email, role: user.role });

        // Set cookie (kept for desktop browsers alongside Bearer token for mobile Safari)
        res.cookie('admin_token', token, {
            ...getAuthCookieOptions(),
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
        });

        res.json({
            token,
            user: {
                id: user._id,
                email: user.email,
                fullName: user.fullName,
                role: user.role
            }
        });
    } catch (error) {
        console.error('Admin login error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export default { login };
