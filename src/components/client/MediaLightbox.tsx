import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

interface MediaLightboxProps {
  isOpen: boolean;
  onClose: () => void;
  mediaType: 'image' | 'video';
  mediaUrl: string;
  caption?: string;
  onDownload?: () => void; // Made optional since we're removing controls
}

export function MediaLightbox({
  isOpen,
  onClose,
  mediaType,
  mediaUrl,
  caption,
}: MediaLightboxProps) {
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Reset state when opening
  useEffect(() => {
    if (isOpen) {
      setIsMuted(true);
    }
  }, [isOpen]);

  // Handle ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Prevent body scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === containerRef.current) {
      onClose();
    }
  };

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center"
      onClick={handleBackdropClick}
    >
      {/* Close Button - only control remaining */}
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-4 right-4 z-10 text-white hover:bg-white/20 h-12 w-12"
        onClick={(e) => { e.stopPropagation(); onClose(); }}
      >
        <X className="h-6 w-6" />
      </Button>

      {/* Media Content - clean, no controls bar */}
      <div className="relative max-w-[95vw] max-h-[95vh] select-none">
        {mediaType === 'image' ? (
          <img
            src={mediaUrl}
            alt={caption || "Mídia em tamanho grande"}
            className="max-w-full max-h-[95vh] object-contain"
            draggable={false}
          />
        ) : (
          <video
            ref={videoRef}
            src={mediaUrl}
            autoPlay
            loop
            muted={isMuted}
            playsInline
            controls
            className="max-w-full max-h-[95vh] object-contain"
            style={{ maxWidth: '95vw' }}
            onVolumeChange={() => {
              if (videoRef.current) {
                setIsMuted(videoRef.current.muted);
              }
            }}
          />
        )}
      </div>
    </div>
  );
}
