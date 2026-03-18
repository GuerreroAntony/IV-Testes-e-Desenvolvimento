import { cn } from "@/lib/utils";

interface LogoProps {
  variant?: "full" | "compact" | "mono" | "icon";
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  showText?: boolean;
}

const sizeMap = {
  sm: { icon: 24, text: "text-sm" },
  md: { icon: 32, text: "text-base" },
  lg: { icon: 40, text: "text-lg" },
  xl: { icon: 56, text: "text-xl" },
};

// SVG Logo Component - Recreates the uploaded design using design system colors
const LogoIconSvg = ({ 
  size = 32, 
  mono = false,
  className 
}: { 
  size?: number; 
  mono?: boolean;
  className?: string;
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="AI Influencer OS Logo"
  >
    <defs>
      <linearGradient id="logoGradient" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="hsl(200 80% 60%)" />
        <stop offset="25%" stopColor="hsl(280 80% 70%)" />
        <stop offset="50%" stopColor="hsl(320 80% 70%)" />
        <stop offset="75%" stopColor="hsl(40 80% 65%)" />
        <stop offset="100%" stopColor="hsl(80 70% 60%)" />
      </linearGradient>
      <linearGradient id="innerGradient" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="hsl(180 70% 50%)" />
        <stop offset="50%" stopColor="hsl(160 84% 39%)" />
        <stop offset="100%" stopColor="hsl(80 70% 55%)" />
      </linearGradient>
    </defs>
    
    {/* Speech bubble outline */}
    <path
      d="M12 8C9.79086 8 8 9.79086 8 12V42C8 44.2091 9.79086 46 12 46H18L24 54L30 46H52C54.2091 46 56 44.2091 56 42V12C56 9.79086 54.2091 8 52 8H12Z"
      stroke={mono ? "currentColor" : "url(#logoGradient)"}
      strokeWidth="2.5"
      fill="none"
    />
    
    {/* Central chip/processor */}
    <rect
      x="26"
      y="22"
      width="12"
      height="12"
      rx="2"
      fill={mono ? "currentColor" : "url(#innerGradient)"}
    />
    
    {/* Circuit traces - top */}
    <path
      d="M32 22V16M32 16L28 12M32 16L36 12"
      stroke={mono ? "currentColor" : "url(#logoGradient)"}
      strokeWidth="2"
      strokeLinecap="round"
    />
    
    {/* Circuit traces - left */}
    <path
      d="M26 28H20M20 28L16 24M20 28L16 32"
      stroke={mono ? "currentColor" : "url(#logoGradient)"}
      strokeWidth="2"
      strokeLinecap="round"
    />
    
    {/* Circuit traces - right */}
    <path
      d="M38 28H44M44 28L48 24M44 28L48 32"
      stroke={mono ? "currentColor" : "url(#logoGradient)"}
      strokeWidth="2"
      strokeLinecap="round"
    />
    
    {/* Circuit traces - bottom */}
    <path
      d="M32 34V38M28 34V40M36 34V40"
      stroke={mono ? "currentColor" : "url(#logoGradient)"}
      strokeWidth="2"
      strokeLinecap="round"
    />
    
    {/* Connection dots */}
    <circle cx="28" cy="12" r="2" fill={mono ? "currentColor" : "url(#logoGradient)"} />
    <circle cx="36" cy="12" r="2" fill={mono ? "currentColor" : "url(#logoGradient)"} />
    <circle cx="16" cy="24" r="2" fill={mono ? "currentColor" : "url(#logoGradient)"} />
    <circle cx="16" cy="32" r="2" fill={mono ? "currentColor" : "url(#logoGradient)"} />
    <circle cx="48" cy="24" r="2" fill={mono ? "currentColor" : "url(#logoGradient)"} />
    <circle cx="48" cy="32" r="2" fill={mono ? "currentColor" : "url(#logoGradient)"} />
    <circle cx="28" cy="40" r="2" fill={mono ? "currentColor" : "url(#logoGradient)"} />
    <circle cx="36" cy="40" r="2" fill={mono ? "currentColor" : "url(#logoGradient)"} />
  </svg>
);

export const Logo = ({ 
  variant = "full", 
  size = "md",
  className,
  showText = true 
}: LogoProps) => {
  const { icon: iconSize, text: textClass } = sizeMap[size];
  const isMono = variant === "mono";
  const isIconOnly = variant === "icon" || !showText;

  return (
    <div 
      className={cn(
        "flex items-center gap-2",
        isMono && "text-foreground",
        className
      )}
    >
      <LogoIconSvg 
        size={iconSize} 
        mono={isMono}
        className={cn(
          isMono && "animate-pulse-subtle"
        )}
      />
      
      {!isIconOnly && (
        <div className="flex flex-col">
          <span className={cn(
            "font-semibold tracking-tight leading-tight",
            textClass
          )}>
            AI Influencer OS
          </span>
          {variant === "full" && (
            <span className="text-xs text-muted-foreground">
              Control Panel
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export const LogoFull = (props: Omit<LogoProps, "variant">) => (
  <Logo {...props} variant="full" />
);

export const LogoCompact = (props: Omit<LogoProps, "variant">) => (
  <Logo {...props} variant="compact" showText={true} />
);

export const LogoMono = (props: Omit<LogoProps, "variant">) => (
  <Logo {...props} variant="mono" showText={false} />
);

export { LogoIconSvg as LogoIcon };

export default Logo;
