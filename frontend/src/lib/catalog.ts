export type PlanKey = 'crown_care' | 'lovely' | 'premium' | 'signature';
export type PurchaseType = 'monthly' | 'one_time';
export type HairOptionKey = 'none' | 'body_wave_24' | 'curly_26' | 'straight_22' | 'straight_28';

export interface HairVariant {
    key: Exclude<HairOptionKey, 'none'>;
    label: string;
    hairLength: '22' | '24' | '26' | '28';
    hairType: 'body-wave' | 'curly' | 'straight';
    oneTimePrice: number;
    monthlyPrice: number;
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

export const HAIR_VARIANTS: {
    key: Exclude<HairOptionKey, 'none'>;
    label: string;
    hairLength: '22' | '24' | '26' | '28';
    hairType: 'body-wave' | 'curly' | 'straight';
}[] = [
    { key: 'body_wave_24', label: 'Body Wave 24"', hairLength: '24', hairType: 'body-wave' },
    { key: 'curly_26', label: 'Curly 26"', hairLength: '26', hairType: 'curly' },
    { key: 'straight_22', label: 'Straight 22"', hairLength: '22', hairType: 'straight' },
    { key: 'straight_28', label: 'Straight 28"', hairLength: '28', hairType: 'straight' },
];

export const PACKAGES: PackageConfig[] = [
    {
        id: 'crown_care',
        name: 'Crown Care',
        description: '5 Crownings (accessories only, no hair)',
        gifts: 5,
        hasHair: false,
        startingMonthly: 59.99,
        startingOneTime: 64.99,
        variants: {
            none: { oneTimePrice: 64.99, monthlyPrice: 59.99 },
        },
    },
    {
        id: 'lovely',
        name: 'Lovely',
        description: '3 virgin hair bundles + 1 Crowning',
        gifts: 1,
        hasHair: true,
        startingMonthly: 89,
        startingOneTime: 99,
        variants: {
            body_wave_24: { oneTimePrice: 99, monthlyPrice: 89 },
            curly_26: { oneTimePrice: 119, monthlyPrice: 109 },
            straight_22: { oneTimePrice: 139, monthlyPrice: 129 },
            straight_28: { oneTimePrice: 149, monthlyPrice: 135 },
        },
    },
    {
        id: 'premium',
        name: 'Premium',
        description: '4 virgin hair bundles + 3 Crownings',
        gifts: 3,
        hasHair: true,
        startingMonthly: 125,
        startingOneTime: 139,
        variants: {
            body_wave_24: { oneTimePrice: 139, monthlyPrice: 125 },
            curly_26: { oneTimePrice: 169, monthlyPrice: 155 },
            straight_22: { oneTimePrice: 189, monthlyPrice: 175 },
            straight_28: { oneTimePrice: 199, monthlyPrice: 179 },
        },
    },
    {
        id: 'signature',
        name: 'Signature',
        description: '4 virgin hair bundles + 5 Crownings',
        gifts: 5,
        hasHair: true,
        startingMonthly: 145,
        startingOneTime: 159,
        variants: {
            body_wave_24: { oneTimePrice: 159, monthlyPrice: 145 },
            curly_26: { oneTimePrice: 189, monthlyPrice: 175 },
            straight_22: { oneTimePrice: 219, monthlyPrice: 199 },
            straight_28: { oneTimePrice: 229, monthlyPrice: 205 },
        },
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

export function getVariantPrice(plan: PlanKey, hairOption: HairOptionKey, purchaseType: PurchaseType): number {
    const pkg = getPackageById(plan);
    if (!pkg) return 0;
    const key = pkg.hasHair ? hairOption : 'none';
    const pricing = pkg.variants[key];
    if (!pricing) return 0;
    return purchaseType === 'monthly' ? pricing.monthlyPrice : pricing.oneTimePrice;
}

export function formatPrice(amount: number): string {
    return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}
