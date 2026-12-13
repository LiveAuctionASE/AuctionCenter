import { Spinner } from '../atoms/Spinner';

type LoadingStateProps = {
  label?: string;
};

export function LoadingState({ label = 'Loading…' }: LoadingStateProps) {
  return (
    <div className="loading-state" role="status">
      <Spinner />
      {label}
    </div>
  );
}
