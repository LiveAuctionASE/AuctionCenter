import { Link } from 'react-router';
import { PageHeading } from '../components/atoms/PageHeading';

export function NotFoundPage() {
  return (
    <>
      <PageHeading>Page not found</PageHeading>
      <Link to="/">Return home</Link>
    </>
  );
}
