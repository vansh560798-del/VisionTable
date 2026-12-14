import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CookieConsentBanner } from './components/CookieConsentBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { CookieConsentProvider } from './context/CookieConsentContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AboutPage, ContactPage, PricingPage } from './pages/CompanyInfoPages';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { PublicRestaurantPage } from './pages/PublicRestaurantPage';
import { DashboardPage } from './pages/DashboardPage';
import { WaiterDashboardPage } from './pages/WaiterDashboardPage';
import { SuperAdminPage } from './pages/SuperAdminPage';
import { TermsPolicyPage } from './pages/TermsPolicyPage';

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <CookieConsentProvider>
          <AuthProvider>
            <ToastProvider>
              <BrowserRouter>
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/pricing" element={<PricingPage />} />
                  <Route path="/terms" element={<TermsPolicyPage initialSection="terms" />} />
                  <Route path="/privacy" element={<TermsPolicyPage initialSection="privacy" />} />
                  <Route path="/refund-policy" element={<TermsPolicyPage initialSection="refund" />} />
                  <Route path="/r/:slug" element={<PublicRestaurantPage />} />
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/waiter" element={<WaiterDashboardPage />} />
                  <Route path="/admin" element={<SuperAdminPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
                <CookieConsentBanner />
              </BrowserRouter>
            </ToastProvider>
          </AuthProvider>
        </CookieConsentProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
