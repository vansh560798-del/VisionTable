import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CookieConsentBanner } from './components/CookieConsentBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { CookieConsentProvider } from './context/CookieConsentContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })),
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const PublicRestaurantPage = lazy(() =>
  import('./pages/PublicRestaurantPage').then((m) => ({ default: m.PublicRestaurantPage })),
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const WaiterDashboardPage = lazy(() =>
  import('./pages/WaiterDashboardPage').then((m) => ({ default: m.WaiterDashboardPage })),
);
const SuperAdminPage = lazy(() =>
  import('./pages/SuperAdminPage').then((m) => ({ default: m.SuperAdminPage })),
);
const AboutPage = lazy(() =>
  import('./pages/CompanyInfoPages').then((m) => ({ default: m.AboutPage })),
);
const ContactPage = lazy(() =>
  import('./pages/CompanyInfoPages').then((m) => ({ default: m.ContactPage })),
);
const PricingPage = lazy(() =>
  import('./pages/CompanyInfoPages').then((m) => ({ default: m.PricingPage })),
);
const TermsPolicyPage = lazy(() =>
  import('./pages/TermsPolicyPage').then((m) => ({ default: m.TermsPolicyPage })),
);

function RouteFallback() {
  return <div className="min-h-screen bg-canvas" aria-hidden="true" />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <CookieConsentProvider>
          <AuthProvider>
            <ToastProvider>
              <BrowserRouter>
                <Suspense fallback={<RouteFallback />}>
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
                </Suspense>
                <CookieConsentBanner />
              </BrowserRouter>
            </ToastProvider>
          </AuthProvider>
        </CookieConsentProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
