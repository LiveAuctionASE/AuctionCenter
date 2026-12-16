import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Alert } from './Alert';
export type NoticeState = { notice?: string };
// Shows a success notice passed in navigation state, such as "Draft auction created.",
// then clears it so a reload does not show it again.
export function PageNotice() {
  const location = useLocation();
  const navigate = useNavigate();
  const [notice] = useState(
    () => (location.state as NoticeState | null)?.notice,
  );
  useEffect(() => {
    if (location.state)
      navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);
  return notice ? <Alert tone="success" title={notice} /> : null;
}
