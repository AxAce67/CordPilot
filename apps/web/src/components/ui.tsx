import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router";

export function Mark({ className = "size-6" }: { className?: string }) {
  return <img src="/favicon.svg" alt="" className={className} />;
}

export function Logo() {
  return (
    <Link to="/" className="brand-logo" aria-label="CordPilot">
      <img src="/brand/logo.svg" alt="" className="brand-light" />
      <img src="/brand/logo-white.svg" alt="" className="brand-dark" />
    </Link>
  );
}

const VARIANTS = {
  primary: "bg-text text-bg border-text shadow-[0_1px_2px_#0000001f] hover:opacity-85",
  secondary:
    "bg-surface text-text border-border-strong shadow-[0_1px_2px_#0000000d] hover:bg-surface-2 hover:border-muted/40",
  ghost: "bg-transparent text-muted border-transparent hover:text-text hover:bg-surface-2",
  danger: "bg-danger text-white border-danger shadow-[0_1px_2px_#0000001f] hover:opacity-90",
} as const;

const SIZES = { sm: "h-8 px-3 text-[13px]", md: "h-9 px-3.5 text-[13px]", lg: "h-10 px-4 text-sm" } as const;

export function buttonClass(variant: keyof typeof VARIANTS = "primary", size: keyof typeof SIZES = "md") {
  return `inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border font-medium transition-[background-color,border-color,opacity,transform] active:translate-y-px disabled:pointer-events-none disabled:opacity-45 ${VARIANTS[variant]} ${SIZES[size]}`;
}

export function Button({
  variant,
  size,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES }) {
  return <button {...props} className={`${buttonClass(variant, size)} ${className}`} />;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-border bg-surface shadow-[var(--shadow-card)] ${className}`}>
      {children}
    </div>
  );
}

export function DiscordIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M20.3 4.4A19.6 19.6 0 0 0 15.4 3l-.6 1.2a18.2 18.2 0 0 0-5.6 0L8.6 3a19.5 19.5 0 0 0-4.9 1.5C.6 9.1-.3 13.7.2 18.2a19.8 19.8 0 0 0 6 3l1.3-2.1a12.8 12.8 0 0 1-2-1l.5-.4a14 14 0 0 0 12 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.7 19.7 0 0 0 6-3c.5-5.2-.9-9.8-3.5-13.8ZM8 15.4c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.6 8 10.6s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z" />
    </svg>
  );
}
