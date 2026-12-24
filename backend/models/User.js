import mongoose from 'mongoose';

const UserSchema = new mongoose.Schema({
    fullName: {
        type: String,
        required: true,
        trim: true,
    },
    email: {
        type: String,
        required: true,
        unique: true,
        index: true,
        lowercase: true,
        trim: true,
    },
    phone: {
        type: String,
        trim: true,
    },
    plan: {
        type: String,
        required: true,
        enum: ['crown_care', 'lovely', 'premium', 'signature', 'essential', 'luxury'],
    },
    purchaseType: {
        type: String,
        enum: ['monthly', 'one_time'],
        default: 'monthly',
    },
    hairOption: {
        type: String,
        enum: ['none', 'body_wave_24', 'curly_26', 'straight_22', 'straight_28'],
    },
    hairLength: {
        type: String,
        enum: ['none', '16', '18', '22', '24', '26', '28'],
    },
    hairType: {
        type: String,
        enum: ['none', 'body-wave', 'straight', 'curly'],
    },
    selectedGifts: [{
        type: String,
    }],
    stripeCustomerId: {
        type: String,
    },
    stripeSessionId: {
        type: String,
    },
    stripeSubscriptionId: {
        type: String,
    },
    subscriptionStatus: {
        type: String,
        enum: ['pending', 'active', 'canceled', 'past_due'],
        default: 'pending',
    },
    planPrice: {
        type: Number,
    },
    activatedAt: {
        type: Date,
    },
    password: {
        type: String,
    },
    passwordResetToken: {
        type: String,
    },
    passwordResetExpires: {
        type: Date,
    },
    passwordResetAttempts: {
        type: Number,
        default: 0,
    },
    forcePasswordChange: {
        type: Boolean,
        default: false,
    },
    role: {
        type: String,
        enum: ['member', 'admin'],
        default: 'member',
    },
    lastPaymentDate: {
        type: Date,
    },
    nextBillingDate: {
        type: Date,
    },
    nextOrderPreferences: {
        hairOption: String,
        hairLength: String,
        hairType: String,
        gifts: [String],
        updatedAt: { type: Date, default: Date.now }
    },
    notes: [{
        type: String,
    }],
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

export default mongoose.model('User', UserSchema);
