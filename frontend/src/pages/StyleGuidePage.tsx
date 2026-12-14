import { useState, type FormEvent } from 'react';
import { Button, ButtonLink } from '../components/atoms/Button';
import { PageHeading } from '../components/atoms/PageHeading';
import { Alert } from '../components/molecules/Alert';
import { Card } from '../components/molecules/Card';
import { EmptyState } from '../components/molecules/EmptyState';
import { LoadingState } from '../components/molecules/LoadingState';
import { Navigation } from '../components/molecules/Navigation';
import { Section } from '../components/molecules/Section';
import { TableContainer } from '../components/molecules/TableContainer';
import { TextField } from '../components/molecules/TextField';
import type { User } from '../types/auth';

const auctions = [
  {
    id: '1',
    item: 'Vintage scooter, 1966',
    category: 'Vehicles',
    bid: '€3,250',
    ends: '18:30',
  },
  {
    id: '2',
    item: 'Steel diving watch, 1971',
    category: 'Watches',
    bid: '€1,840',
    ends: '19:05',
  },
  {
    id: '3',
    item: 'Rosewood lounge chair and ottoman',
    category: 'Furniture',
    bid: '€4,100',
    ends: '20:15',
  },
];

const previewUsers: Array<{ label: string; user: User | null }> = [
  { label: 'Guest', user: null },
  {
    label: 'Bidder',
    user: {
      id: '1',
      name: 'Alex',
      email: 'alex@example.com',
      status: 'active',
      roles: ['bidder'],
    },
  },
  {
    label: 'Cataloguer',
    user: {
      id: '2',
      name: 'Sam',
      email: 'sam@example.com',
      status: 'active',
      roles: ['bidder', 'cataloguer'],
    },
  },
  {
    label: 'Auction manager',
    user: {
      id: '4',
      name: 'Jo',
      email: 'jo@example.com',
      status: 'active',
      roles: ['auction-manager'],
    },
  },
  {
    label: 'Admin',
    user: {
      id: '3',
      name: 'Ada',
      email: 'ada@example.com',
      status: 'active',
      roles: ['admin'],
    },
  },
];

// Development-only overview of the shared components.
export function StyleGuidePage() {
  return (
    <>
      <PageHeading>Style guide</PageHeading>
      <p>Shared components. This page exists only in development.</p>

      <Section title="Buttons">
        <div className="button-row">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button disabled>Disabled</Button>
          <Button isLoading>Saving…</Button>
          <ButtonLink to="/auctions" variant="secondary">
            Link as button
          </ButtonLink>
        </div>
      </Section>

      <Section title="Form fields">
        <ExampleForm />
      </Section>

      <Section title="Cards">
        <div className="card-grid">
          <Card title="Vintage scooter" headingLevel={3}>
            <p>Current bid €3,250</p>
          </Card>
          <Card title="Steel diving watch" headingLevel={3}>
            <p>Current bid €1,840</p>
          </Card>
        </div>
      </Section>

      <Section title="Loading, error, success, and empty">
        <div className="stack">
          <LoadingState label="Loading auctions…" />
          <RetryExample />
          <Alert tone="success" title="Changes saved">
            <p>Your profile is up to date.</p>
          </Alert>
          <EmptyState
            title="No auctions yet"
            action={
              <ButtonLink to="/" variant="secondary">
                Back to home
              </ButtonLink>
            }
          >
            <p>New auctions will appear here.</p>
          </EmptyState>
        </div>
      </Section>

      <Section title="Table">
        <TableContainer label="Auctions ending today">
          <table>
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">Category</th>
                <th scope="col">Current bid</th>
                <th scope="col">Ends</th>
              </tr>
            </thead>
            <tbody>
              {auctions.map((auction) => (
                <tr key={auction.id}>
                  <td>{auction.item}</td>
                  <td>{auction.category}</td>
                  <td>{auction.bid}</td>
                  <td>{auction.ends}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableContainer>
      </Section>

      <Section title="Navigation by sign-in state">
        <div className="stack">
          {previewUsers.map(({ label, user }) => (
            <Navigation
              key={label}
              label={`Navigation preview: ${label}`}
              user={user}
            />
          ))}
        </div>
      </Section>
    </>
  );
}

type FormErrors = { title?: string; price?: string };

function ExampleForm() {
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissions, setSubmissions] = useState(0);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const nextErrors: FormErrors = {};
    if (!String(data.get('title')).trim()) nextErrors.title = 'Enter a title.';
    if (!(Number(data.get('price')) > 0)) {
      nextErrors.price = 'Enter a starting price above 0.';
    }
    setErrors(nextErrors);

    const firstInvalid = nextErrors.title
      ? 'title'
      : nextErrors.price && 'price';
    if (firstInvalid) {
      (form.elements.namedItem(firstInvalid) as HTMLInputElement).focus();
      return;
    }

    // Stands in for an API request.
    setIsSubmitting(true);
    window.setTimeout(() => {
      setIsSubmitting(false);
      setSubmissions((count) => count + 1);
    }, 1000);
  }

  return (
    <form
      className="form"
      aria-label="Example form"
      noValidate
      onSubmit={handleSubmit}
    >
      <TextField
        name="title"
        label="Title"
        hint="Shown in the auction list."
        error={errors.title}
        onChange={() =>
          setErrors((current) => ({ ...current, title: undefined }))
        }
        required
      />
      <TextField
        name="price"
        label="Starting price (€)"
        type="number"
        min={1}
        error={errors.price}
        onChange={() =>
          setErrors((current) => ({ ...current, price: undefined }))
        }
        required
      />
      <div className="button-row">
        <Button type="submit" isLoading={isSubmitting}>
          {isSubmitting ? 'Submitting…' : 'Submit'}
        </Button>
      </div>
      {submissions > 0 && !isSubmitting && (
        <Alert tone="success" title="Submitted">
          <p>Submissions received: {submissions}</p>
        </Alert>
      )}
    </form>
  );
}

function RetryExample() {
  const [isRetrying, setIsRetrying] = useState(false);

  return (
    <Alert
      tone="error"
      title="Could not load auctions"
      isRetrying={isRetrying}
      onRetry={() => {
        setIsRetrying(true);
        window.setTimeout(() => setIsRetrying(false), 1000);
      }}
    >
      <p>Check your connection and try again.</p>
    </Alert>
  );
}
