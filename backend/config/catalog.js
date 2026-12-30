export const HAIR_TEXTURES = [
    { key: 'body_wave', label: 'Body Wave', hairType: 'body-wave' },
    { key: 'curly', label: 'Curly', hairType: 'curly' },
    { key: 'straight', label: 'Straight', hairType: 'straight' },
];

export const HAIR_LENGTHS = ['22', '24', '26', '28'];

export const HAIR_VARIANTS = Object.fromEntries(
    HAIR_TEXTURES.flatMap((texture) =>
        HAIR_LENGTHS.map((length) => {
            const key = `${texture.key}_${length}`;
            return [
                key,
                {
                    hairOption: key,
                    textureKey: texture.key,
                    label: `${texture.label} ${length}"`,
                    hairLength: length,
                    hairType: texture.hairType,
                },
            ];
        })
    )
);

export const HAIR_OPTION_KEYS = Object.keys(HAIR_VARIANTS);

// [monthlyDollars, oneTimeDollars] from Hair_Cabello_Price_List.xlsx
const HAIR_PRICE_TABLES = {
    lovely: {
        body_wave_22: [139, 159],
        body_wave_24: [139, 159],
        body_wave_26: [154, 174],
        body_wave_28: [154, 174],
        curly_22: [159, 179],
        curly_24: [159, 179],
        curly_26: [159, 179],
        curly_28: [159, 179],
        straight_22: [174, 194],
        straight_24: [174, 194],
        straight_26: [179, 199],
        straight_28: [179, 199],
    },
    premium: {
        body_wave_22: [179, 199],
        body_wave_24: [179, 199],
        body_wave_26: [204, 229],
        body_wave_28: [204, 229],
        curly_22: [204, 229],
        curly_24: [204, 229],
        curly_26: [204, 229],
        curly_28: [204, 229],
        straight_22: [224, 249],
        straight_24: [229, 259],
        straight_26: [229, 259],
        straight_28: [234, 264],
    },
    signature: {
        body_wave_22: [204, 229],
        body_wave_24: [204, 229],
        body_wave_26: [229, 259],
        body_wave_28: [229, 259],
        curly_22: [229, 259],
        curly_24: [229, 259],
        curly_26: [229, 259],
        curly_28: [229, 259],
        straight_22: [249, 279],
        straight_24: [254, 284],
        straight_26: [254, 284],
        straight_28: [259, 289],
    },
};

const buildHairVariantsForPackage = (packageKey) => {
    const table = HAIR_PRICE_TABLES[packageKey];
    return Object.fromEntries(
        Object.entries(table).map(([variantKey, [monthlyDollars, oneTimeDollars]]) => {
            const meta = HAIR_VARIANTS[variantKey];
            const baseKey = `${packageKey}_${variantKey}`;
            return [
                variantKey,
                {
                    ...meta,
                    oneTimeCents: Math.round(oneTimeDollars * 100),
                    monthlyCents: Math.round(monthlyDollars * 100),
                    oneTimeLookupKey: `${baseKey}_one_time`,
                    monthlyLookupKey: `${baseKey}_monthly`,
                    oneTimeEnv: `STRIPE_PRICE_${baseKey.toUpperCase()}_ONE_TIME`,
                    monthlyEnv: `STRIPE_PRICE_${baseKey.toUpperCase()}_MONTHLY`,
                },
            ];
        })
    );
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
                oneTimeCents: 11900,
                monthlyCents: 10400,
                oneTimeLookupKey: 'crown_care_one_time',
                monthlyLookupKey: 'crown_care_monthly',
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
        variants: buildHairVariantsForPackage('lovely'),
    },
    premium: {
        key: 'premium',
        name: 'Premium',
        description: '4 virgin hair bundles + 3 Crownings',
        giftLimit: 3,
        hasHair: true,
        variants: buildHairVariantsForPackage('premium'),
    },
    signature: {
        key: 'signature',
        name: 'Signature',
        description: '4 virgin hair bundles + 5 Crownings',
        giftLimit: 5,
        hasHair: true,
        variants: buildHairVariantsForPackage('signature'),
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
 * Stripe lookup key / Price ID from process.env, and Stripe Checkout mode.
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
    const lookupKey = purchaseType === 'monthly' ? variant.monthlyLookupKey : variant.oneTimeLookupKey;
    const priceId = process.env[envKey];
    const unitAmountCents = purchaseType === 'monthly' ? variant.monthlyCents : variant.oneTimeCents;

    return {
        pkg,
        variant,
        envKey,
        lookupKey,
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
