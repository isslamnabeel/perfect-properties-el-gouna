import type { PropertyPhoto } from '../core/types';

/** Resolve a property image: local sample files, or a remote photo with a width hint. */
export const isRemoteImage = (src: string) => /^https?:\/\//i.test(src);

export const photoUrl = (photo: string | PropertyPhoto | undefined | null): string =>
  !photo ? '' : typeof photo === 'string' ? photo : photo.url;

export const photoRoom = (photo: string | PropertyPhoto | undefined | null): string | null =>
  !photo || typeof photo === 'string' ? null : photo.room;

export function imgSrc(src: string, width = 720): string {
  if (!src) return '';
  if (!isRemoteImage(src)) return `/img/${src}.webp`;
  const url = new URL(src);
  url.searchParams.set('im_w', String(width));
  return url.toString();
}

export function imgSrcSet(src: string): string | undefined {
  if (!isRemoteImage(src)) return undefined;
  return `${imgSrc(src, 720)} 720w, ${imgSrc(src, 1200)} 1200w, ${imgSrc(src, 2560)} 2560w`;
}
