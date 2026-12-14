import { lazy, Suspense } from 'solid-js';
import { Router, Route } from '@solidjs/router';
import Layout from './components/Layout';
import ErrorBoundary from './components/ErrorBoundary';
import SplashScreenManager from './pages/SplashScreenManager';

// Super-fast Lazy Route Loading for Instant Code-Splitting & Zero Initial Lag
const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Users = lazy(() => import('./pages/Users'));
const Categories = lazy(() => import('./pages/Categories'));
const ScreenMediaManager = lazy(() => import('./pages/ScreenMediaManager'));
const LiveActivity = lazy(() => import('./pages/LiveActivity'));
const Withdrawals = lazy(() => import('./pages/Withdrawals'));
const SupportDesk = lazy(() => import('./pages/SupportDesk'));
const Earnings = lazy(() => import('./pages/Earnings'));
const Reports = lazy(() => import('./pages/Reports'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Banners = lazy(() => import('./pages/Banners'));
const Settings = lazy(() => import('./pages/Settings'));

const PageLoader = () => (
  <div class="flex items-center justify-center min-h-[50vh]">
    <div class="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
  </div>
);

function App() {
  return (
    <ErrorBoundary>
      <Router>
        <Route
          path="/login"
          component={(props) => (
            <Suspense fallback={<PageLoader />}>
              <Login {...props} />
            </Suspense>
          )}
        />
        
        <Route path="/" component={Layout}>
          <Route
            path=""
            component={(props) => (
              <Suspense fallback={<PageLoader />}>
                <Dashboard {...props} />
              </Suspense>
            )}
          />
          <Route
            path="users"
            component={(props) => (
              <Suspense fallback={<PageLoader />}>
                <Users {...props} />
              </Suspense>
            )}
          />
          <Route
            path="categories"
            component={(props) => (
              <Suspense fallback={<PageLoader />}>
                <Categories {...props} />
              </Suspense>
            )}
          />
          <Route
            path="screen-media"
            component={(props) => (
              <Suspense fallback={<PageLoader />}>
                <ScreenMediaManager {...props} />
              </Suspense>
            )}
          />
          <Route
            path="splash"
            component={SplashScreenManager}
          />
          <Route
            path="live"
            component={(props) => (
              <Suspense fallback={<PageLoader />}>
                <LiveActivity {...props} />
              </Suspense>
            )}
          />
          <Route
            path="withdrawals"
            component={(props) => (
              <Suspense fallback={<PageLoader />}>
                <Withdrawals {...props} />
              </Suspense>
            )}
          />
          <Route
            path="support"
            component={(props) => (
              <Suspense fallback={<PageLoader />}>
                <SupportDesk {...props} />
              </Suspense>
            )}
          />
          <Route
            path="earnings"
            component={(props) => (
              <Suspense fallback={<PageLoader />}>
                <Earnings {...props} />
              </Suspense>
            )}
          />
          <Route
            path="reports"
            component={(props) => (
              <Suspense fallback={<PageLoader />}>
                <Reports {...props} />
              </Suspense>
            )}
          />
          <Route
            path="notifications"
            component={(props) => (
              <Suspense fallback={<PageLoader />}>
                <Notifications {...props} />
              </Suspense>
            )}
          />
          <Route
            path="banners"
            component={(props) => (
              <Suspense fallback={<PageLoader />}>
                <Banners {...props} />
              </Suspense>
            )}
          />
          <Route
            path="settings"
            component={(props) => (
              <Suspense fallback={<PageLoader />}>
                <Settings {...props} />
              </Suspense>
            )}
          />
        </Route>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
