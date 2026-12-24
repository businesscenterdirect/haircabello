import Stripe from 'stripe';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import { GIFT_LIMITS, HAIR_VARIANTS } from '../config/catalog.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2023-10-16',
});

const SENSITIVE_USER_FIELDS = '-password -passwordResetToken -passwordResetExpires -passwordResetAttempts';

const sanitizeUser = (user) => {
    const obj = user?.toObject ? user.toObject() : { ...user };
    delete obj.password;
    delete obj.passwordResetToken;
    delete obj.passwordResetExpires;
    delete obj.passwordResetAttempts;
    return obj;
};

export const getMe = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select(SENSITIVE_USER_FIELDS);
        if (!user) return res.status(404).json({ error: 'User not found' });
        res.json(user);
    } catch (error) {
        console.error('Error fetching profile:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const updateNextOrderPreferences = async (req, res) => {
    try {
        const { hairOption, hairLength, hairType, gifts } = req.body;

        // Basic validation for gifts limit based on current plan
        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ error: 'User not found' });

        if (user.purchaseType === 'one_time') {
            return res.status(400).json({ error: 'One-time purchases do not have recurring next order preferences.' });
        }

        const limit = GIFT_LIMITS[user.plan] ?? 0;

        if (gifts !== undefined) {
            if (!Array.isArray(gifts)) {
                return res.status(400).json({ error: 'Gifts must be an array.' });
            }
            if (gifts.length > limit) {
                return res.status(400).json({ error: `Your ${user.plan} plan only allows up to ${limit} gift(s).` });
            }
        }

        const variant = hairOption && HAIR_VARIANTS[hairOption];
        const nextHairOption = user.plan === 'crown_care'
            ? 'none'
            : (variant ? variant.hairOption : (hairOption || user.nextOrderPreferences?.hairOption || user.hairOption));
        const nextHairLength = user.plan === 'crown_care'
            ? 'none'
            : (variant ? variant.hairLength : (hairLength || user.nextOrderPreferences?.hairLength || user.hairLength));
        const nextHairType = user.plan === 'crown_care'
            ? 'none'
            : (variant ? variant.hairType : (hairType || user.nextOrderPreferences?.hairType || user.hairType));

        user.nextOrderPreferences = {
            hairOption: nextHairOption,
            hairLength: nextHairLength,
            hairType: nextHairType,
            gifts: gifts !== undefined ? gifts : (user.nextOrderPreferences?.gifts || []),
            updatedAt: new Date()
        };

        await user.save();
        res.json({ message: 'Next order preferences updated successfully', preferences: user.nextOrderPreferences });
    } catch (error) {
        console.error('Error updating next order preferences:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const memberCancelSubscription = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ error: 'User not found' });

        if (user.purchaseType === 'one_time') {
            return res.status(400).json({ error: 'One-time purchases do not have a recurring subscription to cancel.' });
        }

        if (user.stripeSubscriptionId) {
            await stripe.subscriptions.cancel(user.stripeSubscriptionId);
        }

        user.subscriptionStatus = 'canceled';
        await user.save();

        res.json({ message: 'Subscription canceled successfully' });
    } catch (error) {
        console.error('Error canceling member subscription:', error);
        res.status(500).json({ error: 'Failed to cancel subscription' });
    }
};

export const getAllMembers = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 25;
        const skip = (page - 1) * limit;

        const members = await User.find({ role: 'member' })
            .select(SENSITIVE_USER_FIELDS)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const totalRecords = await User.countDocuments({ role: 'member' });
        const totalPages = Math.ceil(totalRecords / limit);

        res.json({
            data: members,
            page,
            totalPages,
            totalRecords
        });
    } catch (error) {
        console.error('Error fetching members:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const getMemberById = async (req, res) => {
    try {
        const member = await User.findOne({ _id: req.params.id, role: 'member' }).select(SENSITIVE_USER_FIELDS);
        if (!member) return res.status(404).json({ error: 'Member not found' });
        res.json(member);
    } catch (error) {
        console.error('Error fetching member:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const cancelSubscription = async (req, res) => {
    try {
        const member = await User.findOne({ _id: req.params.id, role: 'member' });
        if (!member) return res.status(404).json({ error: 'Member not found' });

        if (member.purchaseType === 'one_time') {
            return res.status(400).json({ error: 'One-time purchases do not have a recurring subscription to cancel.' });
        }

        if (member.stripeSubscriptionId) {
            await stripe.subscriptions.cancel(member.stripeSubscriptionId);
        }

        member.subscriptionStatus = 'canceled';
        await member.save();

        await AuditLog.create({
            userId: req.user?.id,
            action: 'CANCEL_SUBSCRIPTION',
            targetType: 'User',
            targetId: member._id,
            metadata: { method: 'Admin' }
        });

        res.json({ message: 'Subscription canceled successfully', member: sanitizeUser(member) });
    } catch (error) {
        console.error('Error canceling subscription:', error);
        res.status(500).json({ error: 'Failed to cancel subscription' });
    }
};

export const updateMember = async (req, res) => {
    try {
        const {
            fullName,
            email,
            phone,
            plan,
            purchaseType,
            hairOption,
            hairLength,
            hairType,
            selectedGifts,
            subscriptionStatus
        } = req.body;

        const member = await User.findOne({ _id: req.params.id, role: 'member' });
        if (!member) return res.status(404).json({ error: 'Member not found' });

        if (fullName !== undefined) member.fullName = String(fullName).trim();
        if (email !== undefined) member.email = String(email).trim().toLowerCase();
        if (phone !== undefined) member.phone = String(phone).trim();
        if (plan !== undefined) member.plan = plan;

        if (purchaseType !== undefined) {
            if (purchaseType !== 'monthly' && purchaseType !== 'one_time') {
                return res.status(400).json({ error: 'Invalid purchaseType. Must be monthly or one_time.' });
            }
            member.purchaseType = purchaseType;
            if (purchaseType === 'one_time') {
                member.nextBillingDate = null;
            }
        }

        if (hairOption !== undefined) {
            if (hairOption === 'none') {
                member.hairOption = 'none';
                member.hairLength = 'none';
                member.hairType = 'none';
            } else {
                const variant = HAIR_VARIANTS[hairOption];
                if (!variant) {
                    return res.status(400).json({ error: 'Invalid hairOption.' });
                }
                member.hairOption = variant.hairOption;
                member.hairLength = variant.hairLength;
                member.hairType = variant.hairType;
            }
        } else {
            if (hairLength !== undefined) member.hairLength = hairLength;
            if (hairType !== undefined) member.hairType = hairType;

            if (member.plan === 'crown_care' && plan === 'crown_care') {
                member.hairOption = 'none';
                member.hairLength = 'none';
                member.hairType = 'none';
            } else if (hairLength !== undefined || hairType !== undefined) {
                const matched = Object.values(HAIR_VARIANTS).find(
                    (v) => v.hairLength === member.hairLength && v.hairType === member.hairType
                );
                if (matched) {
                    member.hairOption = matched.hairOption;
                } else if (member.hairLength === 'none' || member.hairType === 'none') {
                    member.hairOption = 'none';
                }
            }
        }

        if (selectedGifts !== undefined) member.selectedGifts = selectedGifts;
        if (subscriptionStatus !== undefined) member.subscriptionStatus = subscriptionStatus;

        await member.save();

        await AuditLog.create({
            userId: req.user?.id,
            action: 'UPDATE_MEMBER',
            targetType: 'User',
            targetId: member._id,
            metadata: { updatedFields: req.body }
        });

        res.json(sanitizeUser(member));
    } catch (error) {
        if (error.name === 'ValidationError') {
            return res.status(400).json({ error: error.message });
        }
        console.error('Error updating member:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const addMemberNote = async (req, res) => {
    try {
        const { note } = req.body;
        if (!note || !note.trim()) {
            return res.status(400).json({ error: 'Note content is required' });
        }

        const member = await User.findOne({ _id: req.params.id, role: 'member' });
        if (!member) return res.status(404).json({ error: 'Member not found' });

        if (!member.notes) {
            member.notes = [];
        }
        member.notes.push(note);
        await member.save();

        await AuditLog.create({
            userId: req.user?.id,
            action: 'ADD_MEMBER_NOTE',
            targetType: 'User',
            targetId: member._id,
            metadata: { note }
        });

        res.json({ message: 'Note added successfully', notes: member.notes });
    } catch (error) {
        console.error('Error adding member note:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export default {
    getMe,
    updateNextOrderPreferences,
    memberCancelSubscription,
    getAllMembers,
    getMemberById,
    cancelSubscription,
    updateMember,
    addMemberNote
};
