import { adminLogout, getAdminAuthHeaders } from './api';

const API_URL = import.meta.env.VITE_API_URL || 'https://haircabello-production.up.railway.app';

const affiliateHeaders = () => {
    const token = localStorage.getItem('affiliate_token');
    return {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
};

let isAffiliateLoggingOut = false;

async function parseAffiliateResponse(
    res: Response,
    fallbackMessage: string,
    onUnauthorized?: () => Promise<void> | void
) {
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
        if ((res.status === 401 || res.status === 403) && onUnauthorized) {
            await onUnauthorized();
        }
        throw new Error(json.error || fallbackMessage);
    }
    return json;
}

// --- AUTH ---
export const affiliateSignup = async (data: {
    name: string; email: string; password: string; paypalEmail?: string; zelleInfo?: string;
}) => {
    const res = await fetch(`${API_URL}/api/affiliate/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Signup failed');
};

export const affiliateLogin = async (email: string, password: string) => {
    const res = await fetch(`${API_URL}/api/affiliate/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: String(email || '').trim().toLowerCase(), password }),
        credentials: 'include'
    });
    const data = await parseAffiliateResponse(res, 'Login failed');
    if (data?.token) {
        localStorage.setItem('affiliate_token', data.token);
    }
    return data;
};

// --- PORTAL ---
export const affiliateGetMe = async () => {
    const res = await fetch(`${API_URL}/api/affiliate/me`, { 
        headers: affiliateHeaders(),
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Failed to load profile', affiliateLogout);
};

export const affiliateLogout = async () => {
    if (isAffiliateLoggingOut) return;
    isAffiliateLoggingOut = true;
    try {
        await fetch(`${API_URL}/api/affiliate/logout`, { method: 'POST', credentials: 'include' });
    } catch {
        // Ignore network errors while clearing client session
    } finally {
        localStorage.removeItem('affiliate_token');
        localStorage.removeItem('affiliate_user');
        window.location.replace('/affiliate/login');
    }
};

export const affiliateGetReferrals = async () => {
    const res = await fetch(`${API_URL}/api/affiliate/referrals`, { 
        headers: affiliateHeaders(),
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Failed to load referrals', affiliateLogout);
};

export const affiliateGetCommissions = async () => {
    const res = await fetch(`${API_URL}/api/affiliate/commissions`, { 
        headers: affiliateHeaders(),
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Failed to load commissions', affiliateLogout);
};

export const affiliateGetCreatives = async () => {
    const res = await fetch(`${API_URL}/api/affiliate/creatives`, { 
        headers: affiliateHeaders(),
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Failed to load creatives', affiliateLogout);
};

export const affiliateUpdateSettings = async (data: { paypalEmail: string; zelleInfo: string }) => {
    const res = await fetch(`${API_URL}/api/affiliate/settings`, {
        method: 'PATCH',
        headers: affiliateHeaders(),
        body: JSON.stringify(data),
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Failed to update settings', affiliateLogout);
};

// --- ADMIN ---
export const adminGetAllAffiliates = async (page = 1, status?: string) => {
    const params = new URLSearchParams({ page: String(page) });
    if (status) params.set('status', status);
    const res = await fetch(`${API_URL}/api/affiliates-admin/?${params}`, { 
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Failed', adminLogout);
};

export const adminGetAffiliateDetail = async (id: string) => {
    const res = await fetch(`${API_URL}/api/affiliates-admin/${id}`, { 
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Failed', adminLogout);
};

export const adminUpdateAffiliateStatus = async (id: string, status: string) => {
    const res = await fetch(`${API_URL}/api/affiliates-admin/${id}/status`, {
        method: 'PATCH',
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status }),
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Failed', adminLogout);
};

export const adminUpdateCommissionStatus = async (id: string, status: string) => {
    const res = await fetch(`${API_URL}/api/affiliates-admin/commissions/${id}/status`, {
        method: 'PATCH',
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status }),
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Failed', adminLogout);
};

export const adminBulkUpdateCommissions = async (affiliateId: string, data: { commissionIds: string[]; status: string; method?: string; notes?: string }) => {
    const res = await fetch(`${API_URL}/api/affiliates-admin/${affiliateId}/bulk-commissions`, {
        method: 'POST',
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(data),
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Failed', adminLogout);
};

export const adminCreatePayout = async (id: string, data: { amount: number; method: string; notes?: string }) => {
    const res = await fetch(`${API_URL}/api/affiliates-admin/${id}/payouts`, {
        method: 'POST',
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(data),
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Failed', adminLogout);
};

export const adminGetAllPayouts = async () => {
    const res = await fetch(`${API_URL}/api/affiliates-admin/payouts/all`, { 
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Failed', adminLogout);
};

export const adminMarkPayoutPaid = async (id: string, method?: string) => {
    const res = await fetch(`${API_URL}/api/affiliates-admin/payouts/${id}`, {
        method: 'PATCH',
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: method ? JSON.stringify({ method }) : undefined,
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Failed', adminLogout);
};

export const adminGetAllCreatives = async () => {
    const res = await fetch(`${API_URL}/api/affiliates-admin/creatives/all`, { 
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Failed', adminLogout);
};

export const adminCreateCreative = async (data: { title: string; fileUrl: string; fileType: string }) => {
    const res = await fetch(`${API_URL}/api/affiliates-admin/creatives`, {
        method: 'POST',
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(data),
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Failed', adminLogout);
};

export const adminDeleteCreative = async (id: string) => {
    const res = await fetch(`${API_URL}/api/affiliates-admin/creatives/${id}`, {
        method: 'DELETE',
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include'
    });
    return parseAffiliateResponse(res, 'Failed', adminLogout);
};
