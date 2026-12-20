import { AccountPage } from '../pages/AccountPage';
import { AdminAccountsPage } from '../pages/AdminAccountsPage';
import { CataloguePage } from '../pages/CataloguePage';
import { CreateAuctionPage } from '../pages/CreateAuctionPage';
import { EditAuctionPage } from '../pages/EditAuctionPage';
import { ManagementPage } from '../pages/ManagementPage';
import { ManageAuctionPage } from '../pages/ManageAuctionPage';
import { RequireAccess } from './RequireAccess';
import { Route, Routes, useLocation } from 'react-router';
import { MainLayout } from '../components/templates/MainLayout';
import { AuctionDetailsPage } from '../pages/AuctionDetailsPage';
import { AuctionsPage } from '../pages/AuctionsPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { LotDetailsPage } from '../pages/LotDetailsPage';
import { LotSearchPage } from '../pages/LotSearchPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { RegisterPage } from '../pages/RegisterPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { StyleGuidePage } from '../pages/StyleGuidePage';

export function AppRouter() {
  const location = useLocation();
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="auctions" element={<AuctionsPage />} />
        <Route path="auctions/:auctionId" element={<AuctionDetailsPage />} />
        <Route path="lots" element={<LotSearchPage />} />
        <Route
          path="auctions/:auctionId/lots/:lotId"
          element={<LotDetailsPage />}
        />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route
          path="reset-password"
          element={<ResetPasswordPage key={location.search} />}
        />
        <Route element={<RequireAccess />}>
          <Route path="account" element={<AccountPage />} />
        </Route>
        <Route element={<RequireAccess roles={['admin']} />}>
          <Route path="admin" element={<AdminAccountsPage />} />
        </Route>
        <Route element={<RequireAccess roles={['cataloguer']} />}>
          <Route path="catalogue" element={<CataloguePage />} />
        </Route>
        <Route element={<RequireAccess roles={['auction-manager']} />}>
          <Route path="management" element={<ManagementPage />} />
          <Route
            path="management/auctions/new"
            element={<CreateAuctionPage />}
          />
          <Route
            path="management/auctions/:auctionId/edit"
            element={<EditAuctionPage />}
          />
          <Route
            path="management/auctions/:auctionId"
            element={<ManageAuctionPage />}
          />
        </Route>
        {import.meta.env.DEV && (
          <Route path="style-guide" element={<StyleGuidePage />} />
        )}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
