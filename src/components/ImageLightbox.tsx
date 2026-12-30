import { X } from 'lucide-react';

interface ImageLightboxProps {
  src: string;
  title: string;
  onClose: () => void;
}

export function ImageLightbox({ src, title, onClose }: ImageLightboxProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 p-4"
      onClick={onClose}
    >
      <div className="flex items-center justify-between text-white pb-3">
        <h3 className="text-base font-semibold truncate pr-4">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
          aria-label="Close image preview"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div
        className="flex-1 flex items-center justify-center overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={src}
          alt={title}
          className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
        />
      </div>
    </div>
  );
}
