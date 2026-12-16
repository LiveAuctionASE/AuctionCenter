import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { apiClient, clearAccessToken } from '../../services/apiClient';
import { useAuth } from '../../hooks/useAuth';
import { useAsyncData } from '../../hooks/useAsyncData';
import { demoChangeEvent } from '../../demo/events';
import type { DemoOverview } from '../../demo/types';
import { textValue } from '../../utils/form';
import { SelectField } from '../molecules/SelectField';
import { DataState } from '../molecules/DataState';
import { ActionForm } from './ActionForm';
async function overview() {
  return (await apiClient.get<DemoOverview>('/demo/state')).data;
}
export default function DemoPanel() {
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const [revision, setRevision] = useState(0);
  const result = useAsyncData(String(revision), overview);
  useEffect(() => {
    const update = () => setRevision((value) => value + 1);
    window.addEventListener(demoChangeEvent, update);
    return () => window.removeEventListener(demoChangeEvent, update);
  }, []);
  async function changeSession(path: string, body?: unknown) {
    await apiClient.post(path, body);
    clearAccessToken();
    navigate('/', { replace: true });
    await refresh();
  }
  return (
    <section className="demo-panel" aria-label="Demo mode">
      <strong>Demo mode — no backend required</strong>
      <p>
        Accounts, auctions and emails are simulated in this browser. Use made-up
        credentials. No email is sent.
      </p>
      <DataState
        loading={result.isLoading}
        error={result.error}
        retry={result.retry}
      >
        {result.data && (
          <>
            <ActionForm
              key={user?.id ?? 'guest'}
              label="Demo account switcher"
              submitLabel="Use demo account"
              successMessage="Demo account selected"
              action={(data) =>
                changeSession('/demo/sign-in', {
                  userId: textValue(data, 'userId'),
                })
              }
            >
              <SelectField
                name="userId"
                label="Demo account"
                defaultValue={user?.id ?? result.data.accounts[0]?.id}
              >
                {result.data.accounts.map((account) => (
                  <option
                    key={account.id}
                    value={account.id}
                    disabled={account.status === 'disabled'}
                  >
                    {account.email} ({account.roles.join(', ')})
                    {account.status === 'disabled' ? ' — disabled' : ''}
                  </option>
                ))}
              </SelectField>
            </ActionForm>
            <details>
              <summary>Demo tools and recovery outbox</summary>
              <p>
                Seeded accounts: bidder@demo.test, cataloguer@demo.test,
                auction-manager@demo.test, admin@demo.test. Their initial
                password is <code>Demo1234!</code>.
              </p>
              <div className="button-row">
                <ActionForm
                  label="Reset demo"
                  submitLabel="Reset all demo data"
                  action={() => changeSession('/demo/reset')}
                />
                <ActionForm
                  label="End demo session"
                  submitLabel="End demo session"
                  action={() => changeSession('/demo/end-session')}
                />
              </div>
              <h2>Demo recovery outbox</h2>
              {result.data.outbox.length === 0 && (
                <p>
                  No reset links yet. Use Forgot your password to create one.
                </p>
              )}
              {result.data.outbox.map((mail) => (
                <article key={mail.token} className="card">
                  <p>To: {mail.email}</p>
                  <p>
                    {mail.used
                      ? 'Already used'
                      : `Expires: ${new Date(mail.expiresAt).toLocaleString()}`}
                  </p>
                  <Link
                    to={`/reset-password?token=${encodeURIComponent(mail.token)}`}
                  >
                    Open reset link for {mail.email}
                  </Link>
                  <ActionForm
                    label={`Expire link for ${mail.email}`}
                    submitLabel="Expire this reset link"
                    action={() =>
                      apiClient.post('/demo/expire-reset', {
                        token: mail.token,
                      })
                    }
                  />
                </article>
              ))}
            </details>
          </>
        )}
      </DataState>
    </section>
  );
}
