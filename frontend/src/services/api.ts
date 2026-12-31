import type { HairOptionKey, PlanKey, PurchaseType } from '@/lib/catalog';

const API_BASE = import.meta.env.VITE_API_URL || 'https://haircabello-production.up.railway.app';

export interface AddressInfo {
    fullName: string;
    street: string;
    city: string;
    state: string;
    zip: string;
    phone: string;
}

export interface SignupPayload {
    fullName: string;
    email: string;
    phone: string;
    plan: PlanKey;
    purchaseType: PurchaseType;
    hairOption: HairOptionKey;
    selectedGifts: string[];
    shippingAddress: AddressInfo;
    billingAddress?: Partial<AddressInfo>;
    password?: string;
}

export interface SignupResponse {
    url: string;
}

let isLoggingOut = false;
let isAdminLoggingOut = false;

export const getMemberAuthHeaders = (extra: Record<string, string> = {}): Record<string, string> => {
    const token = localStorage.getItem('token');
    return {
        ...extra,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
};

export const getAdminAuthHeaders = (extra: Record<string, string> = {}): Record<string, string> => {
    const token = localStorage.getItem('admin_token');
    return {
        ...extra,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
};

async function parseResponseOrThrow(
    res: Response,
    fallbackMessage: string,
    onUnauthorized?: () => Promise<void> | void
) {
    if (!res.ok) {
        if ((res.status === 401 || res.status === 403) && onUnauthorized) {
            await onUnauthorized();
        }
        const errorData = await res.json().catch(() => ({}));
        const detailMessages = errorData.details && typeof errorData.details === 'object'
            ? Object.values(errorData.details).flat().filter(Boolean)
            : [];
        const message = detailMessages.length > 0
            ? String(detailMessages[0])
            : (errorData.error || fallbackMessage);
        throw new Error(message);
    }

    return res.json();
}

export async function startSignup(payload: SignupPayload): Promise<SignupResponse> {
    const res = await fetch(`${API_BASE}/api/signup/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'include'
    });

    return parseResponseOrThrow(res, 'Failed to start signup');
}

export interface SessionDetails {
    name: string;
    email: string;
    plan: string;
    purchaseType: PurchaseType;
    subscriptionStatus: string;
    price: number;
    hairOption?: string;
    hairLength?: string;
    hairType?: string;
    selectedGifts: string[];
    shippingAddress?: AddressInfo | null;
    nextBillingDate: string | null;
    orderDate?: string | null;
}

export async function getSessionDetails(sessionId: string): Promise<SessionDetails> {
    const res = await fetch(`${API_BASE}/api/stripe/session/${sessionId}`, {
        credentials: 'include'
    });

    return parseResponseOrThrow(res, 'Failed to fetch session details');
}

export async function updateNextOrderPreferences(data: { hairOption?: string, hairLength?: string, hairType?: string, gifts?: string[] }) {
    const res = await fetch(`${API_BASE}/api/member/next-order`, {
        method: 'PATCH',
        headers: getMemberAuthHeaders({
            'Content-Type': 'application/json',
        }),
        body: JSON.stringify(data),
        credentials: 'include'
    });
    return parseResponseOrThrow(res, 'Failed to update preferences', logout);
}

export async function createBillingPortal(): Promise<{ url: string }> {
    const res = await fetch(`${API_BASE}/api/member/billing-portal`, {
        method: 'POST',
        headers: getMemberAuthHeaders(),
        credentials: 'include'
    });
    return parseResponseOrThrow(res, 'Failed to create billing portal', logout);
}

// Auth
export async function login(credentials: any) {
    const payload = {
        ...credentials,
        email: String(credentials?.email || '').trim().toLowerCase(),
    };
    const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'include'
    });
    const data = await parseResponseOrThrow(res, 'Login failed');
    if (data?.token) {
        localStorage.setItem('token', data.token);
    }
    return data;
}

export async function forgotPassword(email: string): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: String(email || '').trim().toLowerCase() }),
    });
    return parseResponseOrThrow(res, 'Failed to send verification code');
}

export async function verifyResetOtp(email: string, otp: string): Promise<{ valid: boolean; message: string }> {
    const res = await fetch(`${API_BASE}/api/auth/verify-reset-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: String(email || '').trim().toLowerCase(),
            otp: String(otp || '').trim(),
        }),
    });
    return parseResponseOrThrow(res, 'Invalid or expired verification code');
}

export async function resetPassword(payload: {
    email: string;
    otp: string;
    newPassword: string;
}): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: String(payload.email || '').trim().toLowerCase(),
            otp: String(payload.otp || '').trim(),
            newPassword: payload.newPassword,
        }),
    });
    return parseResponseOrThrow(res, 'Failed to reset password');
}

let cachedProfilePromise: Promise<any> | null = null;
let cachedProfileData: any = null;
let profileCacheTimestamp = 0;

export async function getMyProfile(force = false) {
    const now = Date.now();
    if (!force && cachedProfileData && now - profileCacheTimestamp < 3000) {
        return cachedProfileData;
    }
    if (!force && cachedProfilePromise) {
        return cachedProfilePromise;
    }
    cachedProfilePromise = (async () => {
        try {
            const res = await fetch(`${API_BASE}/api/member/me`, {
                headers: getMemberAuthHeaders(),
                credentials: 'include'
            });
            const data = await parseResponseOrThrow(res, 'Failed to fetch profile', logout);
            cachedProfileData = data;
            profileCacheTimestamp = Date.now();
            return data;
        } finally {
            cachedProfilePromise = null;
        }
    })();
    return cachedProfilePromise;
}

export async function logout() {
    if (isLoggingOut) return;
    isLoggingOut = true;
    cachedProfileData = null;
    cachedProfilePromise = null;
    try {
        await fetch(`${API_BASE}/api/auth/logout`, { method: 'POST', credentials: 'include' });
    } catch {
        // Ignore network errors while clearing client session
    } finally {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.replace('/login');
    }
}

export async function adminLogout() {
    if (isAdminLoggingOut) return;
    isAdminLoggingOut = true;
    try {
        await fetch(`${API_BASE}/api/admin/logout`, { method: 'POST', credentials: 'include' });
    } catch {
        // Ignore network errors while clearing client session
    } finally {
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_user');
        window.location.replace('/admin/login');
    }
}

export async function memberCancelSelf() {
    const res = await fetch(`${API_BASE}/api/member/cancel`, {
        method: 'POST',
        headers: getMemberAuthHeaders(),
        credentials: 'include'
    });
    return parseResponseOrThrow(res, 'Failed to cancel subscription', logout);
}

export const changePassword = async (newPassword: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_BASE}/api/auth/update-password`, {
        method: 'POST',
        headers: getMemberAuthHeaders({
            'Content-Type': 'application/json',
        }),
        body: JSON.stringify({ newPassword }),
        credentials: 'include'
    });

    return parseResponseOrThrow(response, 'Failed to update password', logout);
};

// Admin
export async function adminLogin(credentials: any) {
    const payload = {
        ...credentials,
        email: String(credentials?.email || '').trim().toLowerCase(),
    };
    const res = await fetch(`${API_BASE}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'include'
    });
    const data = await parseResponseOrThrow(res, 'Admin login failed');
    if (data?.token) {
        localStorage.setItem('admin_token', data.token);
    }
    return data;
}

export async function getAdminMe() {
    const res = await fetch(`${API_BASE}/api/admin/me`, {
        cache: 'no-store',
        headers: getAdminAuthHeaders(),
        credentials: 'include'
    });
    return parseResponseOrThrow(res, 'Authentication required', adminLogout);
}

export async function getDashboardStats() {
    const res = await fetch(`${API_BASE}/api/admin/ph3/dashboard`, {
        headers: getAdminAuthHeaders(),
        credentials: 'include'
    });
    return parseResponseOrThrow(res, 'Failed to fetch dashboard stats', adminLogout);
}

export async function getMembers() {
    const res = await fetch(`${API_BASE}/api/members`, {
        headers: getAdminAuthHeaders(),
        credentials: 'include'
    });
    return parseResponseOrThrow(res, 'Failed to fetch members', adminLogout);
}

export async function getMemberById(id: string) {
    const res = await fetch(`${API_BASE}/api/members/${id}`, {
        headers: getAdminAuthHeaders(),
        credentials: 'include'
    });
    return parseResponseOrThrow(res, 'Failed to fetch member', adminLogout);
}

export async function updateMember(id: string, data: any) {
    const res = await fetch(`${API_BASE}/api/members/${id}`, {
        method: 'PATCH',
        headers: getAdminAuthHeaders({
            'Content-Type': 'application/json',
        }),
        body: JSON.stringify(data),
        credentials: 'include'
    });
    return parseResponseOrThrow(res, 'Failed to update member', adminLogout);
}

export async function cancelSubscription(id: string) {
    const res = await fetch(`${API_BASE}/api/members/${id}/cancel`, {
        method: 'POST',
        headers: getAdminAuthHeaders(),
        credentials: 'include'
    });
    return parseResponseOrThrow(res, 'Failed to cancel subscription', adminLogout);
}

export async function addMemberNote(id: string, data: { note: string }) {
    const res = await fetch(`${API_BASE}/api/members/${id}/note`, {
        method: 'POST',
        headers: getAdminAuthHeaders({
            'Content-Type': 'application/json',
        }),
        body: JSON.stringify(data),
        credentials: 'include'
    });
    return parseResponseOrThrow(res, 'Failed to add member note', adminLogout);
}

// Legacy Admin (No-op or empty return to avoid crashes)
export async function getClaims(): Promise<any[] | { data?: any[] }> { return []; }
export async function getClaimById(_id: string) { return null; }
export async function updateClaimStatus(_id: string, _status: string) { return { message: "Not applicable" }; }
export async function assignVendor(_id: string, _vendorId: string) { return { message: "Not applicable" }; }
export async function addClaimNote(_id: string, _note: string) { return { message: "Not applicable" }; }
export async function getClaimsByMember(_memberId: string) { return []; }
export async function getVendors(): Promise<any[]> { return []; }
export async function createVendor(_data?: any) { return { message: "Not applicable" }; }
export async function updateVendor(_id?: string, _data?: any) { return { message: "Not applicable" }; }
export async function deleteVendor(_id?: string) { return { message: "Not applicable" }; }
