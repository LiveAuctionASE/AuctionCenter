import { AppRouter } from './app/AppRouter';
import { AuthProvider } from './app/AuthProvider';

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
