import { useState } from 'react';
import type { Lot, LotPhoto } from '../../types/auction';
import { mainPhotoOf } from '../../utils/lotPhotos';
import { LotImage } from '../atoms/LotImage';
function photosOf(lot: Lot): LotPhoto[] {
  if (lot.photos?.length) return lot.photos;
  return lot.imageUrl ? [{ id: 'image', url: lot.imageUrl }] : [];
}
// Starts with the main photo; the thumbnails below show the others. A lot
// without photos shows the placeholder.
export function LotGallery({ lot }: { lot: Lot }) {
  const photos = photosOf(lot);
  const [chosen, setChosen] = useState(
    () => mainPhotoOf(photos, lot.mainPhotoId ?? null)?.id,
  );
  const count = photos.length;
  const index = Math.max(
    0,
    photos.findIndex((photo) => photo.id === chosen),
  );
  const label = count > 1 ? `, photo ${index + 1} of ${count}` : '';
  return (
    <div className="lot-gallery">
      <LotImage src={photos[index]?.url} alt={`${lot.title}${label}`} />
      {count > 1 && (
        <ul className="lot-thumbnails" aria-label="Lot photos">
          {photos.map((photo, position) => (
            <li key={photo.id}>
              <button
                type="button"
                className="lot-thumbnail"
                aria-label={`Show photo ${position + 1} of ${count}`}
                aria-pressed={position === index}
                onClick={() => setChosen(photo.id)}
              >
                <img src={photo.url} alt="" width={96} height={72} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
