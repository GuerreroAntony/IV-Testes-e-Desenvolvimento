import { User } from "lucide-react";
import { cn } from "@/lib/utils";

interface InfluencerAvatarProps {
  photoUrl?: string | null;
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-24 w-24 text-xl",
};

export function InfluencerAvatar({ photoUrl, name, size = "md", className }: InfluencerAvatarProps) {
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .substring(0, 2);

  if (photoUrl) {
    return (
      <div
        className={cn(
          "rounded-full overflow-hidden bg-muted flex-shrink-0",
          sizeClasses[size],
          className
        )}
      >
        <img
          src={photoUrl}
          alt={name}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-full bg-muted flex items-center justify-center flex-shrink-0",
        sizeClasses[size],
        className
      )}
    >
      {initials || <User className="h-1/2 w-1/2 text-muted-foreground" />}
    </div>
  );
}
