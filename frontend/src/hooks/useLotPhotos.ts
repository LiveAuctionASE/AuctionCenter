import { useState } from 'react';
import type { LotPhoto } from '../types/access';
import { uploadLotPhoto } from '../services/accessService';
import { apiErrorMessage } from '../utils/apiError';
import {
  mainPhotoOf,
  maxPhotosPerLot,
  movePhoto,
  photoFileError,
} from '../utils/lotPhotos';
// Keeps a lot's photos in order while the editor is open. Nothing is
// attached to the lot until the lot itself is saved.
export function useLotPhotos(initial: LotPhoto[], initialMain: string | null) {
  const [photos, setPhotos] = useState(initial);
  const [chosenMain, setChosenMain] = useState(initialMain);
  const [uploading, setUploading] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  async function add(files: File[]) {
    const problems: string[] = [];
    const accepted = files.filter((file) => {
      const problem = photoFileError(file);
      if (problem) problems.push(problem);
      return !problem;
    });
    const room = Math.max(maxPhotosPerLot - photos.length - uploading, 0);
    if (accepted.length > room) {
      problems.push(`A lot can have at most ${maxPhotosPerLot} photos.`);
      accepted.splice(room);
    }
    setErrors(problems);
    setUploading((count) => count + accepted.length);
    for (const file of accepted) {
      try {
        const photo = await uploadLotPhoto(file);
        setPhotos((list) => [...list, photo]);
      } catch (error) {
        setErrors((list) => [
          ...list,
          `${file.name} could not be uploaded. ${apiErrorMessage(error)}`,
        ]);
      } finally {
        setUploading((count) => count - 1);
      }
    }
  }
  return {
    photos,
    mainPhotoId: mainPhotoOf(photos, chosenMain)?.id ?? null,
    uploading,
    errors,
    add,
    remove: (id: string) =>
      setPhotos((list) => list.filter((photo) => photo.id !== id)),
    move: (id: string, step: -1 | 1) =>
      setPhotos((list) => movePhoto(list, id, step)),
    setMain: setChosenMain,
  };
}
export type LotPhotos = ReturnType<typeof useLotPhotos>;
