import { imgSrc, imgSrcSet, isRemoteImage } from '../data/images';

/** Listing and gallery photo. Cards request a small width; gallery and lightbox force 2560. */
export function PropertyImage({
  src,
  alt = '',
  width = 720,
  height,
  loading = 'lazy',
  className,
  sizes = '(max-width: 640px) 86vw, (max-width: 1023px) 46vw, 30vw',
  full = false,
}: {
  src: string;
  alt?: string;
  width?: number;
  height?: number;
  loading?: 'lazy' | 'eager';
  className?: string;
  sizes?: string;
  /** When true, request the 2560px file and skip the smaller srcset candidates. */
  full?: boolean;
}) {
  const remote = isRemoteImage(src);
  const w = full ? 2560 : width;
  return (
    <img
      src={imgSrc(src, w)}
      srcSet={!full && remote ? imgSrcSet(src) : undefined}
      sizes={!full && remote ? sizes : undefined}
      alt={alt}
      loading={loading}
      width={w}
      height={height}
      className={className}
      decoding="async"
      referrerPolicy={remote ? 'no-referrer' : undefined}
    />
  );
}
