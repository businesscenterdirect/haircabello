import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/components/ui/use-toast';
import { ArrowRight, ArrowLeft, Package, Scissors, Gift, User, CreditCard, Sparkles, Truck } from 'lucide-react';
import { AddressInfo, startSignup, SignupPayload } from '@/services/api';
import { PasswordVisibilityToggle } from '@/components/PasswordVisibilityToggle';
import {
    GIFT_OPTIONS,
    HAIR_LENGTHS,
    HAIR_TEXTURES,
    HairLengthValue,
    HairOptionKey,
    HairTextureKey,
    PACKAGES,
    formatPrice,
    getExpectedDeliveryInfo,
    getHairOptionLabel,
    getPackageById,
    getTextureStartingPrice,
    getVariantPrice,
    parseHairOption,
    PlanKey,
} from '@/lib/catalog';

const STEPS = ['Account', 'Package', 'Hair Options', 'Crownings', 'Shipping', 'Review'];

const EMPTY_ADDRESS: AddressInfo = {
    fullName: '',
    street: '',
    city: '',
    state: '',
    zip: '',
    phone: '',
};

const CheckoutFunnel = () => {
    const { toast } = useToast();
    const [step, setStep] = useState(0);
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [sameAsBilling, setSameAsBilling] = useState(false);

    const [billingAddress, setBillingAddress] = useState<AddressInfo>(EMPTY_ADDRESS);
    const [formData, setFormData] = useState<SignupPayload>({
        fullName: '',
        email: '',
        phone: '',
        plan: 'lovely',
        purchaseType: 'monthly',
        hairOption: 'body_wave_22',
        selectedGifts: [],
        shippingAddress: EMPTY_ADDRESS,
        password: '',
    });

    const selectedPkg = getPackageById(formData.plan) || PACKAGES[1];
    const currentPrice = getVariantPrice(formData.plan, formData.hairOption, formData.purchaseType);
    const { texture: selectedTexture, length: selectedLength } = parseHairOption(
        formData.hairOption === 'none' ? 'body_wave_22' : formData.hairOption
    );

    const updateFormData = (updates: Partial<SignupPayload>) => {
        setFormData(prev => ({ ...prev, ...updates }));
    };

    const handleSelectPlan = (planId: PlanKey) => {
        const pkg = getPackageById(planId);
        updateFormData({
            plan: planId,
            hairOption: pkg?.hasHair ? (formData.hairOption === 'none' ? 'body_wave_22' : formData.hairOption) : 'none',
            selectedGifts: [],
        });
    };

    const handleTextureSelect = (texture: HairTextureKey) => {
        const nextOption = `${texture}_${selectedLength}` as HairOptionKey;
        updateFormData({ hairOption: nextOption });
    };

    const handleLengthSelect = (length: HairLengthValue) => {
        const nextOption = `${selectedTexture}_${length}` as HairOptionKey;
        updateFormData({ hairOption: nextOption });
    };

    const handleBillingChange = (field: keyof AddressInfo, value: string) => {
        const updatedBilling = { ...billingAddress, [field]: value };
        setBillingAddress(updatedBilling);
        if (sameAsBilling) {
            updateFormData({ shippingAddress: updatedBilling });
        }
    };

    const handleShippingChange = (field: keyof AddressInfo, value: string) => {
        if (sameAsBilling) {
            setSameAsBilling(false);
        }
        updateFormData({
            shippingAddress: {
                ...formData.shippingAddress,
                [field]: value,
            },
        });
    };

    const handleToggleSameAsBilling = (checked: boolean) => {
        setSameAsBilling(checked);
        if (checked) {
            updateFormData({
                shippingAddress: {
                    fullName: billingAddress.fullName || formData.fullName.trim(),
                    street: billingAddress.street,
                    city: billingAddress.city,
                    state: billingAddress.state,
                    zip: billingAddress.zip,
                    phone: billingAddress.phone || formData.phone.trim(),
                },
            });
        }
    };

    const validateAddress = (addr: AddressInfo, label: string): boolean => {
        if (!addr.fullName.trim() || !addr.street.trim() || !addr.city.trim() || !addr.state.trim() || !addr.zip.trim() || !addr.phone.trim()) {
            toast({
                title: `${label} Required`,
                description: `Please complete all ${label.toLowerCase()} fields.`,
                variant: "destructive",
            });
            return false;
        }
        const digits = addr.phone.replace(/\D/g, '');
        if (digits.length < 10 || digits.length > 15) {
            toast({
                title: "Invalid Phone Number",
                description: `Please enter a valid ${label.toLowerCase()} phone number (at least 10 digits).`,
                variant: "destructive",
            });
            return false;
        }
        return true;
    };

    const nextStep = () => {
        if (step === 0) {
            const fullName = formData.fullName.trim();
            const email = formData.email.trim();
            const phone = formData.phone.trim();

            if (!fullName || !email || !phone || !formData.password) {
                toast({ title: "Required Fields", description: "Please fill in all account details.", variant: "destructive" });
                return;
            }
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                toast({ title: "Invalid Email", description: "Please enter a valid email address.", variant: "destructive" });
                return;
            }
            const phoneDigits = phone.replace(/\D/g, '');
            if (phoneDigits.length < 10 || phoneDigits.length > 15) {
                toast({ title: "Invalid Phone Number", description: "Please enter a valid phone number (at least 10 digits).", variant: "destructive" });
                return;
            }
            if (formData.password.length < 8) {
                toast({ title: "Password Too Short", description: "Password must be at least 8 characters long.", variant: "destructive" });
                return;
            }

            // Prefill name and phone into billing/shipping defaults if still blank
            setBillingAddress(prev => ({
                ...prev,
                fullName: prev.fullName || fullName,
                phone: prev.phone || phone,
            }));
            if (!formData.shippingAddress.fullName || !formData.shippingAddress.phone) {
                updateFormData({
                    shippingAddress: {
                        ...formData.shippingAddress,
                        fullName: formData.shippingAddress.fullName || fullName,
                        phone: formData.shippingAddress.phone || phone,
                    },
                });
            }
        }

        if (step === 4) {
            if (!validateAddress(formData.shippingAddress, "Shipping Address")) {
                return;
            }
        }

        setStep(prev => Math.min(prev + 1, STEPS.length - 1));
    };

    const prevStep = () => setStep(prev => Math.max(prev - 1, 0));

    const handleGiftToggle = (gift: string) => {
        const limit = selectedPkg.gifts;
        const current = formData.selectedGifts;

        if (current.includes(gift)) {
            updateFormData({ selectedGifts: current.filter(g => g !== gift) });
        } else {
            if (current.length < limit) {
                updateFormData({ selectedGifts: [...current, gift] });
            } else {
                toast({
                    title: "Limit Reached",
                    description: `Your ${selectedPkg.name} package allows a maximum of ${limit} Crowning${limit > 1 ? 's' : ''}.`,
                    variant: "destructive"
                });
            }
        }
    };

    const handleFinish = async () => {
        setLoading(true);
        try {
            const trimAddr = (addr: AddressInfo): AddressInfo => ({
                fullName: addr.fullName.trim(),
                street: addr.street.trim(),
                city: addr.city.trim(),
                state: addr.state.trim(),
                zip: addr.zip.trim(),
                phone: addr.phone.trim(),
            });

            const res = await startSignup({
                ...formData,
                fullName: formData.fullName.trim(),
                email: formData.email.trim(),
                phone: formData.phone.trim(),
                shippingAddress: trimAddr(formData.shippingAddress),
                billingAddress: billingAddress.street.trim() ? trimAddr(billingAddress) : undefined,
            });
            window.location.href = res.url; // Redirect to Stripe
        } catch (error: any) {
            toast({ title: "Error", description: error.message, variant: "destructive" });
        } finally {
            setLoading(false);
        }
    };

    const progress = ((step + 1) / STEPS.length) * 100;

    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <div className="flex justify-between text-xs font-medium text-slate-500 uppercase tracking-wider">
                    <span>{STEPS[step]}</span>
                    <span>Step {step + 1} of {STEPS.length}</span>
                </div>
                <Progress value={progress} className="h-1.5" />
            </div>

            {step === 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <User className="h-5 w-5 text-blue-600" /> Account Details
                        </CardTitle>
                        <CardDescription>Enter your contact info to create your member portal.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="fullName">Full Name</Label>
                            <Input id="fullName" value={formData.fullName} onChange={e => updateFormData({ fullName: e.target.value })} placeholder="Jane Doe" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="email">Email Address</Label>
                            <Input id="email" type="email" autoCapitalize="none" autoCorrect="off" autoComplete="email" spellCheck={false} value={formData.email} onChange={e => updateFormData({ email: e.target.value })} placeholder="jane@example.com" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="phone">Phone Number</Label>
                            <Input id="phone" value={formData.phone} onChange={e => updateFormData({ phone: e.target.value })} placeholder="(555) 000-0000" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="password">Password</Label>
                            <div className="relative">
                                <Input
                                    id="password"
                                    type={showPassword ? "text" : "password"}
                                    value={formData.password}
                                    onChange={e => updateFormData({ password: e.target.value })}
                                    placeholder="Min 8 characters"
                                    className="pr-10"
                                />
                                <PasswordVisibilityToggle
                                    visible={showPassword}
                                    onToggle={() => setShowPassword(prev => !prev)}
                                />
                            </div>
                        </div>
                    </CardContent>
                    <CardFooter>
                        <Button className="w-full" onClick={nextStep}>
                            Next: Select Package <ArrowRight className="ml-2 h-4 w-4" />
                        </Button>
                    </CardFooter>
                </Card>
            )}

            {step === 1 && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Package className="h-5 w-5 text-blue-600" /> Select Package
                        </CardTitle>
                        <CardDescription>Choose monthly recurring or a one-time bundle. Free US shipping on all orders.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                            <button
                                type="button"
                                onClick={() => updateFormData({ purchaseType: 'monthly' })}
                                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                                    formData.purchaseType === 'monthly'
                                        ? 'bg-white text-blue-600 shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Monthly Subscription
                            </button>
                            <button
                                type="button"
                                onClick={() => updateFormData({ purchaseType: 'one_time' })}
                                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                                    formData.purchaseType === 'one_time'
                                        ? 'bg-white text-blue-600 shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                One-Time Purchase
                            </button>
                        </div>

                        <div className="grid grid-cols-1 gap-3">
                            {PACKAGES.map((pkg) => {
                                const starting = formData.purchaseType === 'monthly' ? pkg.startingMonthly : pkg.startingOneTime;
                                return (
                                    <div
                                        key={pkg.id}
                                        onClick={() => handleSelectPlan(pkg.id)}
                                        className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                                            formData.plan === pkg.id
                                                ? "border-blue-600 bg-blue-50/50 shadow-md scale-[1.01]"
                                                : "border-slate-100 hover:border-slate-200"
                                        }`}
                                    >
                                        <div className="flex justify-between items-start gap-4">
                                            <div>
                                                <h3 className="font-bold text-slate-900">{pkg.name}</h3>
                                                <p className="text-sm text-slate-500">{pkg.description}</p>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <p className="text-xl font-black text-slate-900">
                                                    {pkg.hasHair ? `From ${formatPrice(starting)}` : formatPrice(starting)}
                                                </p>
                                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                                                    {formData.purchaseType === 'monthly' ? 'Per Month' : 'One-Time'}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </CardContent>
                    <CardFooter className="flex gap-3">
                        <Button variant="outline" className="flex-1" onClick={prevStep}><ArrowLeft className="mr-2 h-4 w-4" /> Back</Button>
                        <Button className="flex-[2]" onClick={nextStep}>Next: Hair Options <ArrowRight className="ml-2 h-4 w-4" /></Button>
                    </CardFooter>
                </Card>
            )}

            {step === 2 && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Scissors className="h-5 w-5 text-blue-600" /> Hair Options
                        </CardTitle>
                        <CardDescription>
                            {selectedPkg.hasHair
                                ? `First choose your hair texture, then select your length for ${selectedPkg.name}.`
                                : `${selectedPkg.name} includes 5 Crownings (accessories only, no hair bundles).`}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {selectedPkg.hasHair ? (
                            <>
                                <div className="space-y-2.5">
                                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                        1. Choose Texture
                                    </Label>
                                    <div className="grid grid-cols-3 gap-2.5">
                                        {HAIR_TEXTURES.map((texture) => {
                                            const minPrice = getTextureStartingPrice(
                                                formData.plan,
                                                texture.key,
                                                formData.purchaseType
                                            );
                                            const active = selectedTexture === texture.key;
                                            return (
                                                <button
                                                    key={texture.key}
                                                    type="button"
                                                    onClick={() => handleTextureSelect(texture.key)}
                                                    className={`p-3 rounded-xl border-2 text-left transition-all ${
                                                        active
                                                            ? "border-blue-600 bg-blue-50/60 shadow-sm"
                                                            : "border-slate-100 hover:border-slate-200"
                                                    }`}
                                                >
                                                    <p className="font-bold text-sm text-slate-900">{texture.label}</p>
                                                    <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                                                        From {formatPrice(minPrice)}
                                                    </p>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="space-y-2.5">
                                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                        2. Choose Length
                                    </Label>
                                    <div className="grid grid-cols-2 gap-2.5">
                                        {HAIR_LENGTHS.map((len) => {
                                            const optionKey = `${selectedTexture}_${len}` as HairOptionKey;
                                            const price = getVariantPrice(formData.plan, optionKey, formData.purchaseType);
                                            const active = selectedLength === len;
                                            return (
                                                <button
                                                    key={len}
                                                    type="button"
                                                    onClick={() => handleLengthSelect(len)}
                                                    className={`p-3.5 rounded-xl border-2 flex items-center justify-between transition-all ${
                                                        active
                                                            ? "border-blue-600 bg-blue-50/60 shadow-sm"
                                                            : "border-slate-100 hover:border-slate-200"
                                                    }`}
                                                >
                                                    <span className="font-bold text-slate-900">{len}"</span>
                                                    <span className="text-sm font-black text-slate-900">
                                                        {formatPrice(price)}
                                                        <span className="text-[10px] font-semibold text-slate-400 ml-0.5">
                                                            {formData.purchaseType === 'monthly' ? '/mo' : ''}
                                                        </span>
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="p-6 rounded-xl bg-blue-50/60 border border-blue-100 text-center space-y-2">
                                <Sparkles className="h-8 w-8 text-blue-600 mx-auto" />
                                <p className="font-bold text-slate-900">Crown Care — Accessories Only</p>
                                <p className="text-sm text-slate-600">
                                    No hair selection required. Click next to pick your 5 Crownings.
                                </p>
                                <p className="text-lg font-black text-blue-600">
                                    {formatPrice(currentPrice)} {formData.purchaseType === 'monthly' ? '/ month' : 'one-time'}
                                </p>
                            </div>
                        )}
                    </CardContent>
                    <CardFooter className="flex gap-3">
                        <Button variant="outline" className="flex-1" onClick={prevStep}><ArrowLeft className="mr-2 h-4 w-4" /> Back</Button>
                        <Button className="flex-[2]" onClick={nextStep}>Next: Pick Crownings <ArrowRight className="ml-2 h-4 w-4" /></Button>
                    </CardFooter>
                </Card>
            )}

            {step === 3 && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Gift className="h-5 w-5 text-blue-600" /> Complimentary Crownings
                        </CardTitle>
                        <CardDescription>
                            Pick {selectedPkg.gifts} Crowning{selectedPkg.gifts > 1 ? 's' : ''} included in your plan.
                            ({formData.selectedGifts.length} selected)
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 gap-2">
                            {GIFT_OPTIONS.map((gift) => (
                                <div
                                    key={gift}
                                    onClick={() => handleGiftToggle(gift)}
                                    className={`flex items-center p-3 rounded-lg border cursor-pointer transition-colors ${
                                        formData.selectedGifts.includes(gift)
                                            ? "border-blue-200 bg-blue-50"
                                            : "border-slate-100 hover:border-slate-200"
                                    }`}
                                >
                                    <Checkbox checked={formData.selectedGifts.includes(gift)} className="mr-3" />
                                    <span className="text-sm font-medium text-slate-700">{gift}</span>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                    <CardFooter className="flex gap-3">
                        <Button variant="outline" className="flex-1" onClick={prevStep}><ArrowLeft className="mr-2 h-4 w-4" /> Back</Button>
                        <Button className="flex-[2]" onClick={nextStep}>Next: Shipping Address <ArrowRight className="ml-2 h-4 w-4" /></Button>
                    </CardFooter>
                </Card>
            )}

            {step === 4 && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Truck className="h-5 w-5 text-blue-600" /> Shipping Address
                        </CardTitle>
                        <CardDescription>Enter where you'd like your products shipped (Free US shipping).</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-100">
                            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Billing Address (Optional — used for auto-fill)
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="sm:col-span-2 space-y-1">
                                    <Label htmlFor="billName" className="text-xs">Full Name</Label>
                                    <Input id="billName" value={billingAddress.fullName} onChange={e => handleBillingChange('fullName', e.target.value)} placeholder="Jane Doe" />
                                </div>
                                <div className="sm:col-span-2 space-y-1">
                                    <Label htmlFor="billStreet" className="text-xs">Street Address, Apt or Suite</Label>
                                    <Input id="billStreet" value={billingAddress.street} onChange={e => handleBillingChange('street', e.target.value)} placeholder="123 Main St, Apt 4B" />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="billCity" className="text-xs">City</Label>
                                    <Input id="billCity" value={billingAddress.city} onChange={e => handleBillingChange('city', e.target.value)} placeholder="Atlanta" />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div className="space-y-1">
                                        <Label htmlFor="billState" className="text-xs">State</Label>
                                        <Input id="billState" value={billingAddress.state} onChange={e => handleBillingChange('state', e.target.value)} placeholder="GA" />
                                    </div>
                                    <div className="space-y-1">
                                        <Label htmlFor="billZip" className="text-xs">ZIP Code</Label>
                                        <Input id="billZip" value={billingAddress.zip} onChange={e => handleBillingChange('zip', e.target.value)} placeholder="30301" />
                                    </div>
                                </div>
                                <div className="sm:col-span-2 space-y-1">
                                    <Label htmlFor="billPhone" className="text-xs">Phone Number</Label>
                                    <Input id="billPhone" value={billingAddress.phone} onChange={e => handleBillingChange('phone', e.target.value)} placeholder="(555) 000-0000" />
                                </div>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                    Shipping Destination
                                </p>
                                <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-blue-600">
                                    <Checkbox
                                        checked={sameAsBilling}
                                        onCheckedChange={(checked) => handleToggleSameAsBilling(Boolean(checked))}
                                    />
                                    Same as billing address
                                </label>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="sm:col-span-2 space-y-1">
                                    <Label htmlFor="shipName">Full Name</Label>
                                    <Input id="shipName" value={formData.shippingAddress.fullName} onChange={e => handleShippingChange('fullName', e.target.value)} placeholder="Jane Doe" />
                                </div>
                                <div className="sm:col-span-2 space-y-1">
                                    <Label htmlFor="shipStreet">Street Address, Apt or Suite</Label>
                                    <Input id="shipStreet" value={formData.shippingAddress.street} onChange={e => handleShippingChange('street', e.target.value)} placeholder="123 Main St, Apt 4B" />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="shipCity">City</Label>
                                    <Input id="shipCity" value={formData.shippingAddress.city} onChange={e => handleShippingChange('city', e.target.value)} placeholder="Atlanta" />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div className="space-y-1">
                                        <Label htmlFor="shipState">State</Label>
                                        <Input id="shipState" value={formData.shippingAddress.state} onChange={e => handleShippingChange('state', e.target.value)} placeholder="GA" />
                                    </div>
                                    <div className="space-y-1">
                                        <Label htmlFor="shipZip">ZIP Code</Label>
                                        <Input id="shipZip" value={formData.shippingAddress.zip} onChange={e => handleShippingChange('zip', e.target.value)} placeholder="30301" />
                                    </div>
                                </div>
                                <div className="sm:col-span-2 space-y-1">
                                    <Label htmlFor="shipPhone">Phone Number</Label>
                                    <Input id="shipPhone" value={formData.shippingAddress.phone} onChange={e => handleShippingChange('phone', e.target.value)} placeholder="(555) 000-0000" />
                                </div>
                            </div>
                        </div>
                    </CardContent>
                    <CardFooter className="flex gap-3">
                        <Button variant="outline" className="flex-1" onClick={prevStep}><ArrowLeft className="mr-2 h-4 w-4" /> Back</Button>
                        <Button className="flex-[2]" onClick={nextStep}>Review Order <ArrowRight className="ml-2 h-4 w-4" /></Button>
                    </CardFooter>
                </Card>
            )}

            {step === 5 && (
                <Card className="border-blue-100 shadow-lg shadow-blue-50">
                    <CardHeader className="bg-slate-50/50">
                        <CardTitle className="flex items-center gap-2">
                            <CreditCard className="h-5 w-5 text-blue-600" /> Review Order
                        </CardTitle>
                        <CardDescription>Confirm your order details before payment.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="divide-y divide-slate-100">
                            <div className="p-5 flex justify-between">
                                <span className="text-sm font-medium text-slate-500 uppercase tracking-tighter">Package</span>
                                <span className="text-sm font-bold text-slate-900">{selectedPkg.name}</span>
                            </div>
                            <div className="p-5 flex justify-between">
                                <span className="text-sm font-medium text-slate-500 uppercase tracking-tighter">Billing</span>
                                <span className="text-sm font-bold text-slate-900">
                                    {formData.purchaseType === 'monthly' ? 'Monthly Subscription' : 'One-Time Purchase'}
                                </span>
                            </div>
                            <div className="p-5 flex justify-between">
                                <span className="text-sm font-medium text-slate-500 uppercase tracking-tighter">Hair Selection</span>
                                <span className="text-sm font-bold text-slate-900">{getHairOptionLabel(formData.hairOption)}</span>
                            </div>
                            <div className="p-5">
                                <span className="text-sm font-medium text-slate-500 uppercase tracking-tighter block mb-2">Selected Crownings</span>
                                <div className="flex flex-wrap gap-1.5">
                                    {formData.selectedGifts.map(g => (
                                        <span key={g} className="px-2 py-0.5 bg-green-50 text-green-700 text-[10px] font-bold rounded-full border border-green-100">
                                            {g}
                                        </span>
                                    ))}
                                    {formData.selectedGifts.length === 0 && <span className="text-xs text-slate-400 italic">No Crownings selected</span>}
                                </div>
                            </div>
                            <div className="p-5 space-y-1">
                                <span className="text-sm font-medium text-slate-500 uppercase tracking-tighter block">Shipping Address</span>
                                <p className="text-sm font-bold text-slate-900">{formData.shippingAddress.fullName}</p>
                                <p className="text-xs text-slate-600">{formData.shippingAddress.street}</p>
                                <p className="text-xs text-slate-600">
                                    {formData.shippingAddress.city}, {formData.shippingAddress.state} {formData.shippingAddress.zip}
                                </p>
                                <p className="text-xs text-slate-500">{formData.shippingAddress.phone}</p>
                            </div>
                            {(() => {
                                const delivery = getExpectedDeliveryInfo(formData.purchaseType);
                                return (
                                    <div className="p-5 space-y-1">
                                        <span className="text-sm font-medium text-slate-500 uppercase tracking-tighter block">Expected Delivery</span>
                                        <p className="text-sm font-bold text-slate-900">{delivery.primaryLine}</p>
                                        <p className="text-xs text-slate-600 leading-relaxed">{delivery.scheduleNote}</p>
                                    </div>
                                );
                            })()}
                            <div className="p-6 bg-blue-50/30 flex justify-between items-center">
                                <div>
                                    <span className="font-bold text-slate-900 block">
                                        {formData.purchaseType === 'monthly' ? 'Monthly Total' : 'One-Time Total'}
                                    </span>
                                    <span className="text-[11px] font-semibold text-green-600">Free US Shipping</span>
                                </div>
                                <span className="text-2xl font-black text-blue-600">{formatPrice(currentPrice)}</span>
                            </div>
                        </div>
                    </CardContent>
                    <CardFooter className="flex flex-col gap-3 p-6 pt-0 mt-6">
                        <Button
                            className="w-full h-12 text-md font-bold bg-blue-600 hover:bg-blue-700 shadow-xl shadow-blue-200"
                            size="lg"
                            disabled={loading}
                            onClick={handleFinish}
                        >
                            {loading ? "Redirecting to Stripe..." : "Continue to Secure Checkout"}
                        </Button>
                        <Button variant="ghost" className="w-full text-slate-400 text-xs font-bold uppercase tracking-widest" onClick={prevStep}>
                            Edit Details
                        </Button>
                    </CardFooter>
                </Card>
            )}
        </div>
    );
};

export default CheckoutFunnel;
