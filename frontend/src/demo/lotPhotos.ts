import type { CatalogueLot, LotPhoto } from '../types/access';
import { mainPhotoOf, maxPhotoBytes, photoTypes } from '../utils/lotPhotos';
import { check, requireUser } from './http';
import type { DemoContext } from './types';
// Demo only: shrink the photo so several fit in browser storage.
async function storableImage(file: File) {
  const bitmap = await createImageBitmap(file).catch(() => undefined);
  check(bitmap, 415, 'UNSUPPORTED_FILE_TYPE');
  const scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}
export async function uploadPhoto(ctx: DemoContext): Promise<LotPhoto> {
  requireUser(ctx, ['cataloguer']);
  const file = ctx.body instanceof FormData ? ctx.body.get('file') : null;
  check(file instanceof File, 422, 'FILE_REQUIRED');
  check(photoTypes.includes(file.type), 415, 'UNSUPPORTED_FILE_TYPE');
  check(file.size <= maxPhotoBytes, 413, 'FILE_TOO_LARGE');
  const photo = { id: crypto.randomUUID(), url: await storableImage(file) };
  ctx.state.uploads.push(photo);
  return photo;
}
// Uploaded photos belong to a lot only once the lot is saved with their ids.
export function attachPhotos(
  ctx: DemoContext,
  current: LotPhoto[],
  ids: string[],
) {
  const photos = ids.flatMap((id) => {
    const photo =
      current.find((item) => item.id === id) ??
      ctx.state.uploads.find((item) => item.id === id);
    return photo ? [photo] : [];
  });
  check(
    photos.length === ids.length && new Set(ids).size === ids.length,
    422,
    'PHOTO_NOT_FOUND',
  );
  ctx.state.uploads = ctx.state.uploads.filter(
    (photo) => !ids.includes(photo.id),
  );
  return photos;
}
// Public responses list allowed fields explicitly, so staff-only values such as
// the reserve price can never leak through.
export function publicLot(lot: CatalogueLot) {
  const { id, auctionId, lotNumber, title, description } = lot;
  const {
    startingPrice,
    closesAt,
    conditionReport,
    estimateLow,
    estimateHigh,
  } = lot;
  const photos = lot.photos ?? [];
  const main = mainPhotoOf(photos, lot.mainPhotoId);
  return {
    id,
    auctionId,
    lotNumber,
    title,
    description,
    startingPrice,
    closesAt,
    conditionReport,
    estimateLow,
    estimateHigh,
    photos,
    mainPhotoId: main?.id ?? null,
    imageUrl: main?.url ?? lot.imageUrl,
  };
}
