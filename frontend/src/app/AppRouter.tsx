import { Route, Routes } from 'react-router';
import { MainLayout } from '../components/templates/MainLayout';
import { AuctionDetailsPage } from '../pages/AuctionDetailsPage';
import { AuctionsPage } from '../pages/AuctionsPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { LotDetailsPage } from '../pages/LotDetailsPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { RegisterPage } from '../pages/RegisterPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { StyleGuidePage } from '../pages/StyleGuidePage';

export function AppRouter() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="auctions" element={<AuctionsPage />} />
        <Route path="auctions/:auctionId" element={<AuctionDetailsPage />} />
        <Route
          path="auctions/:auctionId/lots/:lotId"
          element={<LotDetailsPage />}
        />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        {import.meta.env.DEV && (
          <Route path="style-guide" element={<StyleGuidePage />} />
        )}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
