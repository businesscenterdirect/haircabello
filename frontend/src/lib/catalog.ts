export type PlanKey = 'crown_care' | 'lovely' | 'premium' | 'signature';
export type PurchaseType = 'monthly' | 'one_time';
export type HairTextureKey = 'body_wave' | 'curly' | 'straight';
export type HairLengthValue = '22' | '24' | '26' | '28';
export type HairOptionKey = 'none' | `${HairTextureKey}_${HairLengthValue}`;

export interface HairTextureOption {
    key: HairTextureKey;
    label: string;
    hairType: 'body-wave' | 'curly' | 'straight';
}

export interface HairVariant {
    key: Exclude<HairOptionKey, 'none'>;
    textureKey: HairTextureKey;
    label: string;
    hairLength: HairLengthValue;
    hairType: 'body-wave' | 'curly' | 'straight';
}

export interface PackageConfig {
    id: PlanKey;
    name: string;
    description: string;
    gifts: number;
    hasHair: boolean;
    startingMonthly: number;
    startingOneTime: number;
    variants: Record<string, { oneTimePrice: number; monthlyPrice: number }>;
}

export const HAIR_TEXTURES: HairTextureOption[] = [
    { key: 'body_wave', label: 'Body Wave', hairType: 'body-wave' },
    { key: 'curly', label: 'Curly', hairType: 'curly' },
    { key: 'straight', label: 'Straight', hairType: 'straight' },
];

export const HAIR_LENGTHS: HairLengthValue[] = ['22', '24', '26', '28'];

export const HAIR_VARIANTS: HairVariant[] = HAIR_TEXTURES.flatMap((texture) =>
    HAIR_LENGTHS.map((length) => ({
        key: `${texture.key}_${length}` as Exclude<HairOptionKey, 'none'>,
        textureKey: texture.key,
        label: `${texture.label} ${length}"`,
        hairLength: length,
        hairType: texture.hairType,
    }))
);

const buildPackageVariants = (
    table: Record<Exclude<HairOptionKey, 'none'>, [number, number]>
): Record<string, { oneTimePrice: number; monthlyPrice: number }> =>
    Object.fromEntries(
        Object.entries(table).map(([key, [monthlyPrice, oneTimePrice]]) => [
            key,
            { monthlyPrice, oneTimePrice },
        ])
    );

export const PACKAGES: PackageConfig[] = [
    {
        id: 'crown_care',
        name: 'Crown Care',
        description: '5 Crownings (accessories only, no hair)',
        gifts: 5,
        hasHair: false,
        startingMonthly: 104,
        startingOneTime: 119,
        variants: {
            none: { monthlyPrice: 104, oneTimePrice: 119 },
        },
    },
    {
        id: 'lovely',
        name: 'Lovely',
        description: '3 virgin hair bundles + 1 Crowning',
        gifts: 1,
        hasHair: true,
        startingMonthly: 139,
        startingOneTime: 159,
        variants: buildPackageVariants({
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
        }),
    },
    {
        id: 'premium',
        name: 'Premium',
        description: '4 virgin hair bundles + 3 Crownings',
        gifts: 3,
        hasHair: true,
        startingMonthly: 179,
        startingOneTime: 199,
        variants: buildPackageVariants({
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
        }),
    },
    {
        id: 'signature',
        name: 'Signature',
        description: '4 virgin hair bundles + 5 Crownings',
        gifts: 5,
        hasHair: true,
        startingMonthly: 204,
        startingOneTime: 229,
        variants: buildPackageVariants({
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
        }),
    },
];

export const GIFT_OPTIONS = [
    'Eyeliner',
    'Natural Glow Lip Gloss',
    'Organic Lotion',
    'Mascara',
    'Edge Control',
    'Hair Bonnet',
    'Standard Reusable Eyelashes',
    'Organic Facial Scrub/Cleanser',
];

export const GIFT_LIMITS: Record<string, number> = {
    crown_care: 5,
    lovely: 1,
    premium: 3,
    signature: 5,
    essential: 1,
    luxury: 5,
};

export function getPackageById(plan?: string): PackageConfig | undefined {
    return PACKAGES.find((p) => p.id === plan);
}

export function getPlanDisplayName(plan?: string): string {
    return getPackageById(plan)?.name || (plan ? plan.replace(/_/g, ' ') : 'Plan');
}

export function getHairOptionLabel(hairOption?: string, hairLength?: string, hairType?: string): string {
    if (hairOption === 'none' || hairLength === 'none' || hairType === 'none') {
        return 'Accessories Only (No Hair)';
    }
    const found = HAIR_VARIANTS.find((v) => v.key === hairOption);
    if (found) return found.label;
    if (hairLength && hairType) {
        return `${hairLength}" ${hairType.replace('-', ' ')}`;
    }
    return 'Not selected';
}

export function parseHairOption(hairOption?: string): { texture: HairTextureKey; length: HairLengthValue } {
    const matched = HAIR_VARIANTS.find((v) => v.key === hairOption);
    if (matched) {
        return { texture: matched.textureKey, length: matched.hairLength };
    }
    return { texture: 'body_wave', length: '22' };
}

export function getVariantPrice(plan: PlanKey, hairOption: HairOptionKey, purchaseType: PurchaseType): number {
    const pkg = getPackageById(plan);
    if (!pkg) return 0;
    const key = pkg.hasHair ? hairOption : 'none';
    const pricing = pkg.variants[key];
    if (!pricing) return 0;
    return purchaseType === 'monthly' ? pricing.monthlyPrice : pricing.oneTimePrice;
}

export function getTextureStartingPrice(
    plan: PlanKey,
    texture: HairTextureKey,
    purchaseType: PurchaseType
): number {
    const prices = HAIR_LENGTHS.map((len) =>
        getVariantPrice(plan, `${texture}_${len}` as HairOptionKey, purchaseType)
    ).filter((p) => p > 0);
    return prices.length > 0 ? Math.min(...prices) : 0;
}

export function formatPrice(amount: number): string {
    return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

export interface ExpectedDeliveryInfo {
    rangeText: string;
    primaryLine: string;
    timelineLine: string;
    scheduleNote: string;
}

/**
 * Computes the expected 2–4 week (14–28 day) delivery window from an order date.
 */
export function getExpectedDeliveryInfo(
    purchaseType: PurchaseType = 'monthly',
    orderDate?: string | Date | null
): ExpectedDeliveryInfo {
    const parsed = orderDate ? new Date(orderDate) : new Date();
    const baseDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed;

    const start = new Date(baseDate);
    start.setDate(start.getDate() + 14);
    const end = new Date(baseDate);
    end.setDate(end.getDate() + 28);

    const formatShortDate = (d: Date) =>
        d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    const rangeText = `${formatShortDate(start)} – ${formatShortDate(end)}`;

    if (purchaseType === 'one_time') {
        return {
            rangeText,
            primaryLine: `Estimated delivery: ${rangeText}`,
            timelineLine: `2–4 weeks (${rangeText})`,
            scheduleNote: 'Arrives in 2–4 weeks. Tracking is emailed with every shipment.',
        };
    }

    return {
        rangeText,
        primaryLine: `First box arrives: ${rangeText}`,
        timelineLine: `2–4 weeks (${rangeText})`,
        scheduleNote: 'Then every month, right on schedule. Tracking is emailed with every shipment.',
    };
}
