import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { forgotPassword, verifyResetOtp, resetPassword } from "@/services/api";
import { Sparkles, Mail, KeyRound, Lock, ChevronRight, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { PasswordVisibilityToggle } from "@/components/PasswordVisibilityToggle";

type Step = "email" | "otp" | "password";

const ForgotPassword = () => {
    const navigate = useNavigate();
    const [step, setStep] = useState<Step>("email");
    const [email, setEmail] = useState("");
    const [otp, setOtp] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleSendOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        const normalized = email.trim().toLowerCase();
        if (!normalized) return;

        setLoading(true);
        try {
            const data = await forgotPassword(normalized);
            setEmail(normalized);
            toast.success(data.message || "Reset code sent to your email.");
            setStep("otp");
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to send reset code");
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedOtp = otp.trim();
        if (!/^\d{6}$/.test(trimmedOtp)) {
            toast.error("Please enter the 6-digit verification code.");
            return;
        }

        setLoading(true);
        try {
            await verifyResetOtp(email, trimmedOtp);
            toast.success("Code verified. Please choose a new password.");
            setStep("password");
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Invalid or expired code");
        } finally {
            setLoading(false);
        }
    };

    const handleResendOtp = async () => {
        setLoading(true);
        try {
            const data = await forgotPassword(email);
            setOtp("");
            toast.success(data.message || "A new verification code has been sent.");
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to resend code");
        } finally {
            setLoading(false);
        }
    };

    const handleResetPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newPassword.length < 8) {
            toast.error("Password must be at least 8 characters long.");
            return;
        }
        if (newPassword !== confirmPassword) {
            toast.error("Passwords do not match.");
            return;
        }

        setLoading(true);
        try {
            const data = await resetPassword({
                email,
                otp: otp.trim(),
                newPassword,
            });
            toast.success(data.message || "Password reset successfully!");
            navigate("/login");
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to reset password");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans selection:bg-blue-100">
            <div className="max-w-md w-full">
                <div className="text-center mb-10">
                    <div className="inline-flex items-center justify-center p-4 bg-white rounded-3xl shadow-xl shadow-blue-500/5 mb-6 border border-slate-100">
                        <Sparkles className="h-10 w-10 text-blue-600" />
                    </div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tighter italic">HairCabello</h1>
                    <p className="text-slate-500 mt-2 font-medium">
                        {step === "email" && "Reset Your Member Password"}
                        {step === "otp" && "Enter Your Verification Code"}
                        {step === "password" && "Create a New Password"}
                    </p>
                </div>

                {step === "email" && (
                    <form onSubmit={handleSendOtp} className="bg-white rounded-[2rem] border border-slate-200 p-10 shadow-2xl shadow-blue-100/20 space-y-8">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Email Address</label>
                            <div className="relative group">
                                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                                <input
                                    type="email"
                                    autoCapitalize="none"
                                    autoCorrect="off"
                                    autoComplete="email"
                                    spellCheck={false}
                                    className="w-full h-14 bg-slate-50 border border-slate-100 rounded-2xl pl-12 pr-4 text-slate-900 font-bold focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                                    placeholder="your@email.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                />
                            </div>
                            <p className="text-xs text-slate-500 px-1 pt-1">
                                We&apos;ll send a 6-digit one-time verification code to your email.
                            </p>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full h-14 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-black rounded-2xl transition-all shadow-xl shadow-blue-500/20 flex items-center justify-center gap-2 group uppercase tracking-widest text-xs"
                        >
                            {loading ? "Sending Code..." : (
                                <>
                                    Send Verification Code
                                    <ChevronRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
                                </>
                            )}
                        </button>

                        <div className="text-center">
                            <Link to="/login" className="inline-flex items-center gap-1.5 text-[10px] font-black text-slate-400 hover:text-blue-600 uppercase tracking-widest">
                                <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
                            </Link>
                        </div>
                    </form>
                )}

                {step === "otp" && (
                    <form onSubmit={handleVerifyOtp} className="bg-white rounded-[2rem] border border-slate-200 p-10 shadow-2xl shadow-blue-100/20 space-y-8">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">6-Digit Code</label>
                            <div className="relative group">
                                <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    maxLength={6}
                                    className="w-full h-14 bg-slate-50 border border-slate-100 rounded-2xl pl-12 pr-4 text-slate-900 font-bold tracking-[0.35em] focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                                    placeholder="000000"
                                    value={otp}
                                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                                    required
                                />
                            </div>
                            <p className="text-xs text-slate-500 px-1 pt-1">
                                Sent to <span className="font-semibold text-slate-700">{email}</span>. Code expires in 10 minutes.
                            </p>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full h-14 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-black rounded-2xl transition-all shadow-xl shadow-blue-500/20 flex items-center justify-center gap-2 group uppercase tracking-widest text-xs"
                        >
                            {loading ? "Verifying..." : (
                                <>
                                    Verify Code
                                    <ChevronRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
                                </>
                            )}
                        </button>

                        <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest">
                            <button
                                type="button"
                                onClick={() => setStep("email")}
                                className="text-slate-400 hover:text-blue-600 inline-flex items-center gap-1"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" /> Change Email
                            </button>
                            <button
                                type="button"
                                disabled={loading}
                                onClick={handleResendOtp}
                                className="text-blue-600 hover:underline disabled:opacity-50"
                            >
                                Resend Code
                            </button>
                        </div>
                    </form>
                )}

                {step === "password" && (
                    <form onSubmit={handleResetPassword} className="bg-white rounded-[2rem] border border-slate-200 p-10 shadow-2xl shadow-blue-100/20 space-y-8">
                        <div className="space-y-6">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">New Password</label>
                                <div className="relative group">
                                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                                    <input
                                        type={showNewPassword ? "text" : "password"}
                                        autoComplete="new-password"
                                        minLength={8}
                                        className="w-full h-14 bg-slate-50 border border-slate-100 rounded-2xl pl-12 pr-11 text-slate-900 font-bold focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                                        placeholder="Min 8 characters"
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        required
                                    />
                                    <PasswordVisibilityToggle
                                        visible={showNewPassword}
                                        onToggle={() => setShowNewPassword((prev) => !prev)}
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">Confirm Password</label>
                                <div className="relative group">
                                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                                    <input
                                        type={showConfirmPassword ? "text" : "password"}
                                        autoComplete="new-password"
                                        minLength={8}
                                        className="w-full h-14 bg-slate-50 border border-slate-100 rounded-2xl pl-12 pr-11 text-slate-900 font-bold focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                                        placeholder="Repeat new password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        required
                                    />
                                    <PasswordVisibilityToggle
                                        visible={showConfirmPassword}
                                        onToggle={() => setShowConfirmPassword((prev) => !prev)}
                                    />
                                </div>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full h-14 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-black rounded-2xl transition-all shadow-xl shadow-blue-500/20 flex items-center justify-center gap-2 group uppercase tracking-widest text-xs"
                        >
                            {loading ? "Resetting Password..." : (
                                <>
                                    Save New Password
                                    <ChevronRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
                                </>
                            )}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};

export default ForgotPassword;
