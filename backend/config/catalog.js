export const HAIR_VARIANTS = {
    body_wave_24: {
        hairOption: 'body_wave_24',
        label: 'Body Wave 24"',
        hairLength: '24',
        hairType: 'body-wave',
    },
    curly_26: {
        hairOption: 'curly_26',
        label: 'Curly 26"',
        hairLength: '26',
        hairType: 'curly',
    },
    straight_22: {
        hairOption: 'straight_22',
        label: 'Straight 22"',
        hairLength: '22',
        hairType: 'straight',
    },
    straight_28: {
        hairOption: 'straight_28',
        label: 'Straight 28"',
        hairLength: '28',
        hairType: 'straight',
    },
};

export const CATALOG = {
    crown_care: {
        key: 'crown_care',
        name: 'Crown Care',
        description: '5 Crownings (accessories only, no hair)',
        giftLimit: 5,
        hasHair: false,
        variants: {
            none: {
                hairOption: 'none',
                label: 'Standard',
                hairLength: 'none',
                hairType: 'none',
                oneTimeCents: 6499,
                monthlyCents: 5999,
                oneTimeEnv: 'STRIPE_PRICE_CROWN_CARE_ONE_TIME',
                monthlyEnv: 'STRIPE_PRICE_CROWN_CARE_MONTHLY',
            },
        },
    },
    lovely: {
        key: 'lovely',
        name: 'Lovely',
        description: '3 virgin hair bundles + 1 Crowning',
        giftLimit: 1,
        hasHair: true,
        variants: {
            body_wave_24: {
                ...HAIR_VARIANTS.body_wave_24,
                oneTimeCents: 9900,
                monthlyCents: 8900,
                oneTimeEnv: 'STRIPE_PRICE_LOVELY_BODY_WAVE_24_ONE_TIME',
                monthlyEnv: 'STRIPE_PRICE_LOVELY_BODY_WAVE_24_MONTHLY',
            },
            curly_26: {
                ...HAIR_VARIANTS.curly_26,
                oneTimeCents: 11900,
                monthlyCents: 10900,
                oneTimeEnv: 'STRIPE_PRICE_LOVELY_CURLY_26_ONE_TIME',
                monthlyEnv: 'STRIPE_PRICE_LOVELY_CURLY_26_MONTHLY',
            },
            straight_22: {
                ...HAIR_VARIANTS.straight_22,
                oneTimeCents: 13900,
                monthlyCents: 12900,
                oneTimeEnv: 'STRIPE_PRICE_LOVELY_STRAIGHT_22_ONE_TIME',
                monthlyEnv: 'STRIPE_PRICE_LOVELY_STRAIGHT_22_MONTHLY',
            },
            straight_28: {
                ...HAIR_VARIANTS.straight_28,
                oneTimeCents: 14900,
                monthlyCents: 13500,
                oneTimeEnv: 'STRIPE_PRICE_LOVELY_STRAIGHT_28_ONE_TIME',
                monthlyEnv: 'STRIPE_PRICE_LOVELY_STRAIGHT_28_MONTHLY',
            },
        },
    },
    premium: {
        key: 'premium',
        name: 'Premium',
        description: '4 virgin hair bundles + 3 Crownings',
        giftLimit: 3,
        hasHair: true,
        variants: {
            body_wave_24: {
                ...HAIR_VARIANTS.body_wave_24,
                oneTimeCents: 13900,
                monthlyCents: 12500,
                oneTimeEnv: 'STRIPE_PRICE_PREMIUM_BODY_WAVE_24_ONE_TIME',
                monthlyEnv: 'STRIPE_PRICE_PREMIUM_BODY_WAVE_24_MONTHLY',
            },
            curly_26: {
                ...HAIR_VARIANTS.curly_26,
                oneTimeCents: 16900,
                monthlyCents: 15500,
                oneTimeEnv: 'STRIPE_PRICE_PREMIUM_CURLY_26_ONE_TIME',
                monthlyEnv: 'STRIPE_PRICE_PREMIUM_CURLY_26_MONTHLY',
            },
            straight_22: {
                ...HAIR_VARIANTS.straight_22,
                oneTimeCents: 18900,
                monthlyCents: 17500,
                oneTimeEnv: 'STRIPE_PRICE_PREMIUM_STRAIGHT_22_ONE_TIME',
                monthlyEnv: 'STRIPE_PRICE_PREMIUM_STRAIGHT_22_MONTHLY',
            },
            straight_28: {
                ...HAIR_VARIANTS.straight_28,
                oneTimeCents: 19900,
                monthlyCents: 17900,
                oneTimeEnv: 'STRIPE_PRICE_PREMIUM_STRAIGHT_28_ONE_TIME',
                monthlyEnv: 'STRIPE_PRICE_PREMIUM_STRAIGHT_28_MONTHLY',
            },
        },
    },
    signature: {
        key: 'signature',
        name: 'Signature',
        description: '4 virgin hair bundles + 5 Crownings',
        giftLimit: 5,
        hasHair: true,
        variants: {
            body_wave_24: {
                ...HAIR_VARIANTS.body_wave_24,
                oneTimeCents: 15900,
                monthlyCents: 14500,
                oneTimeEnv: 'STRIPE_PRICE_SIGNATURE_BODY_WAVE_24_ONE_TIME',
                monthlyEnv: 'STRIPE_PRICE_SIGNATURE_BODY_WAVE_24_MONTHLY',
            },
            curly_26: {
                ...HAIR_VARIANTS.curly_26,
                oneTimeCents: 18900,
                monthlyCents: 17500,
                oneTimeEnv: 'STRIPE_PRICE_SIGNATURE_CURLY_26_ONE_TIME',
                monthlyEnv: 'STRIPE_PRICE_SIGNATURE_CURLY_26_MONTHLY',
            },
            straight_22: {
                ...HAIR_VARIANTS.straight_22,
                oneTimeCents: 21900,
                monthlyCents: 19900,
                oneTimeEnv: 'STRIPE_PRICE_SIGNATURE_STRAIGHT_22_ONE_TIME',
                monthlyEnv: 'STRIPE_PRICE_SIGNATURE_STRAIGHT_22_MONTHLY',
            },
            straight_28: {
                ...HAIR_VARIANTS.straight_28,
                oneTimeCents: 22900,
                monthlyCents: 20500,
                oneTimeEnv: 'STRIPE_PRICE_SIGNATURE_STRAIGHT_28_ONE_TIME',
                monthlyEnv: 'STRIPE_PRICE_SIGNATURE_STRAIGHT_28_MONTHLY',
            },
        },
    },
};

export const GIFT_LIMITS = {
    crown_care: 5,
    lovely: 1,
    premium: 3,
    signature: 5,
    essential: 1,
    luxury: 5,
};

/**
 * Resolves a (plan, hairOption, purchaseType) selection to its catalog metadata,
 * Stripe Price ID from process.env, and Stripe Checkout mode.
 */
export function resolveCatalogSelection({ plan, hairOption, purchaseType }) {
    const pkg = CATALOG[plan];
    if (!pkg) {
        return { error: 'Invalid package selected.' };
    }

    const effectiveHairOption = pkg.hasHair ? hairOption : 'none';
    const variant = pkg.variants[effectiveHairOption];
    if (!variant) {
        return { error: `Invalid hair option "${hairOption}" for ${pkg.name}.` };
    }

    if (purchaseType !== 'monthly' && purchaseType !== 'one_time') {
        return { error: 'Purchase type must be monthly or one_time.' };
    }

    const envKey = purchaseType === 'monthly' ? variant.monthlyEnv : variant.oneTimeEnv;
    const priceId = process.env[envKey];
    const unitAmountCents = purchaseType === 'monthly' ? variant.monthlyCents : variant.oneTimeCents;

    return {
        pkg,
        variant,
        envKey,
        priceId,
        purchaseType,
        stripeMode: purchaseType === 'monthly' ? 'subscription' : 'payment',
        unitAmountCents,
        giftLimit: pkg.giftLimit,
        hairOption: variant.hairOption,
        hairLength: variant.hairLength,
        hairType: variant.hairType,
    };
}
