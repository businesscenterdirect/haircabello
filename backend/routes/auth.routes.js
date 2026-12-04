import express from 'express';
const router = express.Router();
import authController from '../controllers/auth.controller.js';
import { memberAuth, getAuthCookieOptions } from '../middleware/roleAuth.middleware.js';

router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/update-password', memberAuth, authController.updatePassword);
router.post('/logout', (req, res) => {
    res.clearCookie('token', getAuthCookieOptions());
    res.json({ message: 'Logged out successfully' });
});

export default router;
