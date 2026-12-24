import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { affiliateLogin } from "@/services/affiliateApi";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { PasswordVisibilityToggle } from "@/components/PasswordVisibilityToggle";

export default function AffiliateLogin() {
    const navigate = useNavigate();
    const [form, setForm] = useState({ email: "", password: "" });
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const data = await affiliateLogin(form.email, form.password);
            localStorage.setItem("affiliate_user", JSON.stringify(data.affiliate));
            navigate("/affiliate/dashboard");
        } catch (err: any) {
            toast.error(err.message || "Login failed");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-8">
                <div className="flex items-center gap-3 mb-6">
                    <div className="bg-blue-600 p-2 rounded-xl">
                        <Sparkles className="h-5 w-5 text-white" />
                    </div>
                    <div>
                        <p className="font-black text-slate-900 tracking-tighter italic">HairCabello</p>
                        <p className="text-sm text-slate-500">Affiliate Portal</p>
                    </div>
                </div>
                <h1 className="text-2xl font-bold text-slate-900 mb-1">Welcome back</h1>
                <p className="text-sm text-slate-500 mb-6">Sign in to your affiliate account</p>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <input
                        type="email" placeholder="Email address" required
                        autoCapitalize="none" autoCorrect="off" autoComplete="email" spellCheck={false}
                        value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                    <div className="relative">
                        <input
                            type={showPassword ? "text" : "password"} placeholder="Password" required
                            value={form.password} onChange={e => setForm({ ...form, password: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 pl-4 pr-11 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                        />
                        <PasswordVisibilityToggle
                            visible={showPassword}
                            onToggle={() => setShowPassword((prev) => !prev)}
                        />
                    </div>
                    <button
                        type="submit" disabled={loading}
                        className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-all"
                    >
                        {loading ? "Signing in…" : "Sign In"}
                    </button>
                </form>
                <p className="text-center text-sm text-slate-500 mt-6">
                    Don't have an account?{" "}
                    <Link to="/affiliate/signup" className="text-blue-600 font-semibold hover:underline">Apply now</Link>
                </p>
            </div>
        </div>
    );
}
