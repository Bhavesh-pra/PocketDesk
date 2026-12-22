import { Link } from "react-router-dom";

interface BrandLogoProps {
  /** "icon" = square app icon only, "lockup" = icon + PocketDesk wordmark, "full" = full uploaded brand lockup */
  variant?: "icon" | "lockup" | "full";
  size?: "sm" | "md" | "lg";
  to?: string;
  className?: string;
  showWordmarkOnMobile?: boolean;
}

const iconSizes = {
  sm: "w-7 h-7 rounded-lg",
  md: "w-8 h-8 rounded-xl",
  lg: "w-12 h-12 rounded-2xl",
};

const textSizes = {
  sm: "text-sm",
  md: "text-lg",
  lg: "text-xl",
};

export default function BrandLogo({
  variant = "lockup",
  size = "md",
  to,
  className = "",
  showWordmarkOnMobile = true,
}: BrandLogoProps) {
  const content =
    variant === "full" ? (
      <div className={`inline-flex items-center justify-center rounded-2xl bg-white border border-[#E4E1D8] px-4 py-2 shadow-paper ${className}`}>
        <img
          src="/pocketdesk-logo.png"
          alt="PocketDesk — AI Document Platform"
          className="h-12 w-auto object-contain"
        />
      </div>
    ) : (
      <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
        <img
          src="/pocketdesk-icon.png"
          alt={variant === "icon" ? "PocketDesk" : ""}
          className={`${iconSizes[size]} object-cover bg-white p-0.5 shadow-sm ring-1 ring-[#141824]/10 shrink-0`}
        />
        {variant === "lockup" && (
          <span
            className={`${textSizes[size]} font-semibold tracking-tight text-[#141824] ${
              showWordmarkOnMobile ? "inline" : "hidden sm:inline"
            }`}
          >
            Pocket<span className="text-[#2347D9]">Desk</span>
          </span>
        )}
      </div>
    );

  if (to) {
    return (
      <Link
        to={to}
        className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2347D9] rounded-xl"
      >
        {content}
      </Link>
    );
  }

  return content;
}
