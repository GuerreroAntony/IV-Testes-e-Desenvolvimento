import { cn } from "@/lib/utils";

interface WatermarkOverlayProps {
  className?: string;
  text?: string;
}

/**
 * Diagonal watermark overlay for preview content.
 * Applies a repeating diagonal watermark pattern across the content.
 */
export function WatermarkOverlay({ 
  className,
  text = "influencersvirtuais.com.br" 
}: WatermarkOverlayProps) {
  // Create multiple rows of watermark text for diagonal effect
  const rows = Array.from({ length: 12 }, (_, i) => i);
  
  return (
    <div 
      className={cn(
        "absolute inset-0 overflow-hidden pointer-events-none select-none z-10",
        className
      )}
    >
      <div 
        className="absolute inset-0 flex flex-col justify-center items-center"
        style={{
          transform: "rotate(-30deg) scale(1.5)",
          transformOrigin: "center center",
        }}
      >
        {rows.map((row) => (
          <div 
            key={row}
            className="flex gap-8 whitespace-nowrap py-4"
            style={{
              marginLeft: row % 2 === 0 ? "0" : "-100px",
            }}
          >
            {Array.from({ length: 6 }, (_, i) => (
              <span 
                key={i}
                className="text-sm font-bold tracking-wide uppercase"
                style={{
                  color: "rgba(128, 128, 128, 0.25)",
                  textShadow: "0 0 1px rgba(0,0,0,0.1)",
                }}
              >
                {text}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
