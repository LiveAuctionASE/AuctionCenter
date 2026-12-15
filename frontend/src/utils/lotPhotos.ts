import type { LotPhoto } from '../types/access';
// The same limits are documented for the backend in docs/auth-backend-handoff.md.
export const photoTypes = ['image/jpeg', 'image/png', 'image/webp'];
export const maxPhotoBytes = 5 * 1024 * 1024;
export const maxPhotosPerLot = 10;
export const photoRules = `JPEG, PNG or WebP, up to 5 MB each, at most ${maxPhotosPerLot} photos.`;
export function photoFileError(file: File) {
  if (!photoTypes.includes(file.type))
    return `${file.name} is not a JPEG, PNG or WebP image.`;
  if (file.size > maxPhotoBytes) return `${file.name} is larger than 5 MB.`;
  return undefined;
}
// The chosen main photo, or the first one when none is chosen.
export function mainPhotoOf(photos: LotPhoto[], mainPhotoId: string | null) {
  return photos.find((photo) => photo.id === mainPhotoId) ?? photos[0];
}
export function movePhoto(photos: LotPhoto[], id: string, step: -1 | 1) {
  const from = photos.findIndex((photo) => photo.id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= photos.length) return photos;
  const next = [...photos];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
