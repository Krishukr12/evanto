import { SafeImage } from '@/components/ui/safe-image';

export function BlogCardImage({ src, alt, index }: { src?: string; alt: string; index: number }) {
  return (
    <div className="relative aspect-[3/2] overflow-hidden bg-surface">
      <SafeImage
        src={src}
        alt={alt}
        fallbackIndex={index + 100}
        className="object-cover transition-transform duration-500 group-hover:scale-105"
        sizes="(max-width: 768px) 100vw, 33vw"
      />
    </div>
  );
}
