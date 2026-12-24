import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import Success from "./pages/Success";
import Cancel from "./pages/Cancel";
import Admin from "./pages/Admin";
import NotFound from "./pages/NotFound";
import Login from "./pages/auth/Login";
import ForgotPassword from "./pages/auth/ForgotPassword";
import AdminLogin from "./pages/admin/AdminLogin";
import MemberDashboard from "./pages/member/Dashboard";
import { Navigate } from "react-router-dom";

import Dashboard from "./pages/admin/Dashboard";
import Members from "./pages/admin/Members";
import MemberDetail from "./pages/admin/MemberDetail";
import Claims from "./pages/admin/Claims";
import ClaimDetail from "./pages/admin/ClaimDetail";
import Payments from "./pages/admin/Payments";
import Vendors from "./pages/admin/Vendors";
import MemberSettings from "./pages/member/Settings";
import ChangePassword from "./pages/member/ChangePassword";
import { Affiliates as AdminAffiliates, Settings as AdminSettings } from "./pages/admin/Placeholders";

const getStoredUser = (key: string) => {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}');
  } catch {
    return {};
  }
};

// Auth Guard Component
const ProtectedRoute = ({ children, requiredRole }: { children: React.ReactNode, requiredRole?: 'admin' | 'member' }) => {
  const adminUser = getStoredUser('admin_user');
  const memberUser = getStoredUser('user');

  if (requiredRole === 'admin') {
    if (!adminUser.id || adminUser.role !== 'admin') return <Navigate to="/admin/login" replace />;
    return <>{children}</>;
  }

  if (requiredRole === 'member') {
    if (!memberUser.id || memberUser.role !== 'member') return <Navigate to="/login" replace />;
    return <>{children}</>;
  }

  return <>{children}</>;
};

// Affiliate Auth Guard
const AffiliateProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const affiliateUser = getStoredUser('affiliate_user');
  if (!affiliateUser.id || affiliateUser.role !== 'affiliate') return <Navigate to="/affiliate/login" replace />;
  return <>{children}</>;
};

const queryClient = new QueryClient();

const DomainRouter = () => {
  const hostname = window.location.hostname;

  if (hostname.includes('affiliates.') || hostname.includes('affiliate.')) {
    return <Navigate to="/affiliate/login" replace />;
  }
  if (hostname.includes('member.') || hostname.includes('members.')) {
    return <Navigate to="/login" replace />;
  }
  if (hostname.includes('admin.') || hostname.includes('admins.')) {
    return <Navigate to="/admin/login" replace />;
  }

  return <Index />;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/" element={<DomainRouter />} />
          <Route path="/bundles" element={<Index />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/success" element={<Success />} />
          <Route path="/welcome" element={<Success />} />
          <Route path="/cancel" element={<Cancel />} />

          {/* Phase 3 Admin Routes (Protected) */}
          <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/admin/dashboard" element={<ProtectedRoute requiredRole="admin"><Dashboard /></ProtectedRoute>} />
          <Route path="/admin/members" element={<ProtectedRoute requiredRole="admin"><Members /></ProtectedRoute>} />
          <Route path="/admin/members/:id" element={<ProtectedRoute requiredRole="admin"><MemberDetail /></ProtectedRoute>} />
          <Route path="/admin/claims" element={<ProtectedRoute requiredRole="admin"><Claims /></ProtectedRoute>} />
          <Route path="/admin/claims/:id" element={<ProtectedRoute requiredRole="admin"><ClaimDetail /></ProtectedRoute>} />
          <Route path="/admin/payments" element={<ProtectedRoute requiredRole="admin"><Payments /></ProtectedRoute>} />
          <Route path="/admin/vendors" element={<ProtectedRoute requiredRole="admin"><Vendors /></ProtectedRoute>} />
          <Route path="/admin/affiliates" element={<ProtectedRoute requiredRole="admin"><AdminAffiliates /></ProtectedRoute>} />
          <Route path="/admin/settings" element={<ProtectedRoute requiredRole="admin"><AdminSettings /></ProtectedRoute>} />

          {/* Phase 4 Member Routes (Protected) */}
          <Route path="/member/dashboard" element={<ProtectedRoute requiredRole="member"><MemberDashboard /></ProtectedRoute>} />
          <Route path="/member/settings" element={<ProtectedRoute requiredRole="member"><MemberSettings /></ProtectedRoute>} />
          <Route path="/member/change-password" element={<ProtectedRoute requiredRole="member"><ChangePassword /></ProtectedRoute>} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);


export default App;
