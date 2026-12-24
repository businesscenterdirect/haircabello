import { Eye, EyeOff } from "lucide-react";

interface PasswordVisibilityToggleProps {
  visible: boolean;
  onToggle: () => void;
  className?: string;
}

/**
 * Accessible eye-icon toggle button placed inside a `relative` password field wrapper.
 */
export const PasswordVisibilityToggle = ({
  visible,
  onToggle,
  className = "text-slate-400 hover:text-slate-600",
}: PasswordVisibilityToggleProps) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={visible ? "Hide password" : "Show password"}
    title={visible ? "Hide password" : "Show password"}
    className={`absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded-md transition-colors focus:outline-none ${className}`}
  >
    {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
  </button>
);
