import { useEffect, useRef, useState } from 'react';
import type { LotPhoto } from '../types/access';
import { uploadLotPhoto } from '../services/accessService';
import { apiErrorMessage } from '../utils/apiError';
import {
  mainPhotoOf,
  maxPhotosPerLot,
  movePhoto,
  photoFileError,
} from '../utils/lotPhotos';
export type KeptPhotos = { photos: LotPhoto[]; mainPhotoId: string | null };
// Called when an upload fails, with the photos uploaded so far and the form
// the photos belong to, so the editor can keep both if the session ended.
type UploadFailed = (
  error: unknown,
  kept: KeptPhotos,
  form?: HTMLFormElement | null,
) => void;
// Keeps a lot's photos in order while the editor is open. Nothing is
// attached to the lot until the lot itself is saved.
export function useLotPhotos(
  initial: LotPhoto[],
  initialMain: string | null,
  onUploadFailed?: UploadFailed,
) {
  const [photos, setPhotos] = useState(initial);
  const [chosenMain, setChosenMain] = useState(initialMain);
  const [uploading, setUploading] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  // The latest shown photos and main choice, read when an upload fails.
  // Both can change while an upload is running.
  const shown = useRef({ photos, chosenMain });
  useEffect(() => {
    shown.current = { photos, chosenMain };
  });
  function keptWith(added: LotPhoto[]): KeptPhotos {
    const { photos: known, chosenMain: main } = shown.current;
    const kept = [
      ...known,
      ...added.filter((photo) => !known.some((item) => item.id === photo.id)),
    ];
    return {
      photos: kept,
      mainPhotoId: mainPhotoOf(kept, main)?.id ?? null,
    };
  }
  async function add(files: File[], form?: HTMLFormElement | null) {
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
    const added: LotPhoto[] = [];
    for (const file of accepted) {
      try {
        const photo = await uploadLotPhoto(file);
        added.push(photo);
        setPhotos((list) => [...list, photo]);
      } catch (error) {
        onUploadFailed?.(error, keptWith(added), form);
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
