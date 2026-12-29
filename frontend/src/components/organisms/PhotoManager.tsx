import type { LotPhotos } from '../../hooks/useLotPhotos';
import { photoRules, photoTypes } from '../../utils/lotPhotos';
import { Button } from '../atoms/Button';
import { FieldGroup } from '../molecules/FieldGroup';
import { FileUploadField } from '../molecules/FileUploadField';
import { Alert } from '../molecules/Alert';
// Moving a photo moves its buttons too, so keep keyboard focus on the moved photo.
function focusAfterMove(id: string, step: -1 | 1) {
  requestAnimationFrame(() => {
    const item = document.querySelector(`[data-photo-id="${CSS.escape(id)}"]`);
    const buttons = item?.querySelectorAll<HTMLButtonElement>('[data-move]');
    const same = [...(buttons ?? [])].find(
      (button) => button.dataset.move === String(step),
    );
    const target = same && !same.disabled ? same : buttons?.[step < 0 ? 1 : 0];
    target?.focus();
  });
}
export function PhotoManager({
  state,
  error,
}: {
  state: LotPhotos;
  error?: string;
}) {
  const { photos, mainPhotoId, uploading } = state;
  return (
    <FieldGroup
      title="Photos"
      className="photo-manager"
      icon="image"
      step="03"
      description="A great first impression starts with a great photo."
    >
      <FileUploadField
        label="Add photos"
        hint={photoRules}
        accept={photoTypes.join(',')}
        error={error}
        onFiles={(files, form) => {
          void state.add(files, form);
        }}
      />
      <p className="field-hint">
        The first photo is selected as the main image. You can change it below.
      </p>
      {state.errors.length > 0 && (
        <Alert tone="error" title="Some photos were not added">
          <ul>
            {state.errors.map((message, index) => (
              <li key={`${index}-${message}`}>{message}</li>
            ))}
          </ul>
        </Alert>
      )}
      {photos.length > 0 && (
        <ol className="photo-list">
          {photos.map((photo, index) => {
            const label = `photo ${index + 1}`;
            return (
              <li
                key={photo.id}
                className="photo-item"
                data-photo-id={photo.id}
              >
                <img
                  src={photo.url}
                  alt={`Preview of ${label}`}
                  width={160}
                  height={120}
                />
                <label className="checkbox-label">
                  <input
                    type="radio"
                    name="mainPhoto"
                    checked={photo.id === mainPhotoId}
                    onChange={() => state.setMain(photo.id)}
                  />
                  Main photo<span className="visually-hidden"> ({label})</span>
                </label>
                <div className="button-row">
                  {([-1, 1] as const).map((step) => (
                    <Button
                      key={step}
                      variant="secondary"
                      data-move={step}
                      disabled={
                        step < 0 ? index === 0 : index === photos.length - 1
                      }
                      onClick={() => {
                        state.move(photo.id, step);
                        focusAfterMove(photo.id, step);
                      }}
                    >
                      {step < 0 ? 'Move up' : 'Move down'}
                      <span className="visually-hidden"> {label}</span>
                    </Button>
                  ))}
                  <Button
                    variant="secondary"
                    onClick={() => state.remove(photo.id)}
                  >
                    Remove<span className="visually-hidden"> {label}</span>
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {uploading > 0 && (
        <p role="status">
          Uploading {uploading} {uploading === 1 ? 'photo' : 'photos'}…
        </p>
      )}
    </FieldGroup>
  );
}
