import { expect, it } from 'vitest';
import {
  mainPhotoOf,
  maxPhotoBytes,
  movePhoto,
  photoFileError,
} from '../../src/utils/lotPhotos';
import { publicLot } from '../../src/demo/lotPhotos';
import type { CatalogueLot } from '../../src/types/access';
const photos = ['a', 'b', 'c'].map((id) => ({ id, url: `/${id}.jpg` }));
const file = (name: string, type: string, size = 10) =>
  new File([new Uint8Array(size)], name, { type });
it('accepts JPEG, PNG and WebP photos up to 5 MB', () => {
  for (const type of ['image/jpeg', 'image/png', 'image/webp'])
    expect(photoFileError(file('photo', type))).toBeUndefined();
  expect(photoFileError(file('photo.gif', 'image/gif'))).toBe(
    'photo.gif is not a JPEG, PNG or WebP image.',
  );
  expect(photoFileError(file('big.jpg', 'image/jpeg', maxPhotoBytes + 1))).toBe(
    'big.jpg is larger than 5 MB.',
  );
});
it('reorders photos and falls back to the first photo as the main photo', () => {
  expect(movePhoto(photos, 'c', -1).map((photo) => photo.id)).toEqual([
    'a',
    'c',
    'b',
  ]);
  expect(movePhoto(photos, 'a', -1)).toBe(photos);
  expect(movePhoto(photos, 'c', 1)).toBe(photos);
  expect(movePhoto(photos, 'missing', 1)).toBe(photos);
  expect(mainPhotoOf(photos, 'b')?.id).toBe('b');
  expect(mainPhotoOf(photos, 'removed')?.id).toBe('a');
  expect(mainPhotoOf([], null)).toBeUndefined();
});
it('never includes the hidden reserve or the preparation status in public lots', () => {
  const lot: CatalogueLot = {
    id: 'l1',
    auctionId: 'a1',
    lotNumber: 1,
    title: 'Watch',
    description: 'Description',
    conditionReport: 'Good',
    startingPrice: 100,
    estimateLow: 150,
    estimateHigh: 250,
    reservePrice: 3333,
    closesAt: '2027-01-15T19:00:00Z',
    status: 'published',
    photos,
    mainPhotoId: 'b',
  };
  const shown = publicLot(lot);
  expect(shown).not.toHaveProperty('reservePrice');
  expect(shown).not.toHaveProperty('status');
  expect(JSON.stringify(shown)).not.toContain('3333');
  expect(shown).toMatchObject({ imageUrl: '/b.jpg', mainPhotoId: 'b', photos });
});
