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
  onPublished: () => Promise<unknown>;
  // Loads the page data again and resolves to whether that worked.
  onCheckAgain: () => Promise<boolean>;
};
// A refused publication, and the check it was refused after.
type Refusal = {
  check: PublicationCheck;
  message: string;
  problems?: PublicationProblem[];
};
const statusText = { checking: 'Checking…', checked: 'Checked again.' };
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
  const [refusal, setRefusal] = useState<Refusal>();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<keyof typeof statusText>();
  // A newer check replaces what an earlier refusal reported.
  const refused = refusal?.check === check ? refusal : undefined;
  const problems = refused?.problems ?? check.problems;
  const ready = !refused?.problems && check.ready;
  const waiting = busy || status === 'checking';
  async function publish() {
    if (waiting) return;
    setBusy(true);
    setStatus(undefined);
    try {
      await publishAuction(auctionId);
    } catch (error) {
      setRefusal({
        check,
        message: apiErrorMessage(error),
        problems: blockedProblems(error) ?? refused?.problems,
      });
      setBusy(false);
      return;
    }
    await onPublished();
    setBusy(false);
  }
  // Only the data is loaded again: forms with entries stay as they are.
  async function checkAgain() {
    if (waiting) return;
    setStatus('checking');
    setStatus((await onCheckAgain()) ? 'checked' : undefined);
  }
  return (
    <Section title="Publish auction">
      {refused && (
        <Alert tone="error" title="The auction was not published">
          {refused.message}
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
        <Button
          onClick={publish}
          disabled={!ready || status === 'checking'}
          isLoading={busy}
        >
          Publish auction
        </Button>
        <Button variant="secondary" onClick={checkAgain} disabled={busy}>
          Check again
        </Button>
      </div>
      <p role="status" className="field-hint">
        {status && statusText[status]}
      </p>
    </Section>
  );
}
