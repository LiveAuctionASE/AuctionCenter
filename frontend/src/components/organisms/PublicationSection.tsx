import { useId, useState } from 'react';
import type { PublicationCheck, PublicationProblem } from '../../types/access';
import { publishAuction } from '../../services/accessService';
import { apiErrorMessage } from '../../utils/apiError';
import { blockedProblems, problemMessage } from '../../utils/publication';
import { Button } from '../atoms/Button';
import { Alert } from '../molecules/Alert';
import { Section } from '../molecules/Section';

type Props = {
  auctionId: string;
  check: PublicationCheck;
  onPublished: () => void;
  onCheckAgain: () => void;
};
// The backend checks terms, auction and lot details, ready lots and closing
// times. Publishing is possible only once it reports that all are met, and it
// checks again when publishing; a refusal shows its problems, never success.
export function PublicationSection({
  auctionId,
  check,
  onPublished,
  onCheckAgain,
}: Props) {
  const listId = useId();
  const [blocked, setBlocked] = useState<PublicationProblem[]>();
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);
  const problems = blocked ?? check.problems;
  const ready = !blocked && check.ready;
  async function publish() {
    if (busy) return;
    setBusy(true);
    setFailure(undefined);
    try {
      await publishAuction(auctionId);
      onPublished();
    } catch (error) {
      setFailure(apiErrorMessage(error));
      setBlocked((current) => blockedProblems(error) ?? current);
      setBusy(false);
    }
  }
  return (
    <Section title="Publish auction">
      {failure && (
        <Alert tone="error" title="The auction was not published">
          {failure}
        </Alert>
      )}
      {ready ? (
        <p>
          All publication checks passed. Publishing makes the auction and its
          lots public; they can no longer be edited afterwards.
        </p>
      ) : (
        <>
          <p id={listId}>Before this auction can be published:</p>
          <ul aria-labelledby={listId}>
            {problems.map((problem, index) => (
              <li key={`${index}-${problem.code}`}>
                {problemMessage(problem)}
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="button-row">
        <Button onClick={publish} disabled={!ready} isLoading={busy}>
          Publish auction
        </Button>
        <Button variant="secondary" onClick={onCheckAgain} disabled={busy}>
          Check again
        </Button>
      </div>
    </Section>
  );
}
