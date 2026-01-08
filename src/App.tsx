import { useEffect } from 'react';
import { IonApp, IonRouterOutlet, IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel, IonSpinner, setupIonicReact } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { Route, Redirect, Switch } from 'react-router-dom';
import { home, barbell, sparkles, person } from 'ionicons/icons';

// Store
import { useAuthStore, useHasActiveSubscription } from './store/authStore';

// Pages
import HomePage from './pages/HomePage';
import WorkoutPage from './pages/WorkoutPage';
import CoachPage from './pages/CoachPage';
import ProfilePage from './pages/ProfilePage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import PaywallPage from './pages/PaywallPage';

// Initialize Ionic
setupIonicReact({
  mode: 'ios',
});

// ============================================
// PROTECTED TABS COMPONENT
// ============================================

const ProtectedTabs: React.FC = () => {
  return (
    <IonTabs>
      <IonRouterOutlet>
        <Route exact path="/tabs/home" component={HomePage} />
        <Route exact path="/tabs/workout" component={WorkoutPage} />
        <Route exact path="/tabs/coach" component={CoachPage} />
        <Route exact path="/tabs/profile" component={ProfilePage} />
        <Route exact path="/tabs">
          <Redirect to="/tabs/home" />
        </Route>
      </IonRouterOutlet>

      <IonTabBar slot="bottom">
        <IonTabButton tab="home" href="/tabs/home">
          <IonIcon icon={home} />
          <IonLabel>Home</IonLabel>
        </IonTabButton>

        <IonTabButton tab="workout" href="/tabs/workout">
          <IonIcon icon={barbell} />
          <IonLabel>Workout</IonLabel>
        </IonTabButton>

        <IonTabButton tab="coach" href="/tabs/coach">
          <IonIcon icon={sparkles} />
          <IonLabel>Coach</IonLabel>
        </IonTabButton>

        <IonTabButton tab="profile" href="/tabs/profile">
          <IonIcon icon={person} />
          <IonLabel>Profile</IonLabel>
        </IonTabButton>
      </IonTabBar>
    </IonTabs>
  );
};

// ============================================
// AUTH GUARD COMPONENT
// ============================================

const AuthGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuthStore();
  const hasActiveSubscription = useHasActiveSubscription();

  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }

  if (!hasActiveSubscription) {
    return <Redirect to="/paywall" />;
  }

  return <>{children}</>;
};

// ============================================
// MAIN APP COMPONENT
// ============================================

function App() {
  const { initialize, isLoading } = useAuthStore();

  // Initialize auth on app load
  useEffect(() => {
    initialize();
  }, [initialize]);

  // Show loading spinner during initialization
  if (isLoading) {
    return (
      <IonApp>
        <div className="flex items-center justify-center min-h-screen bg-white">
          <IonSpinner name="crescent" />
        </div>
      </IonApp>
    );
  }

  return (
    <IonApp>
      <IonReactRouter>
        <Switch>
          {/* Auth Routes */}
          <Route exact path="/login" component={LoginPage} />
          <Route exact path="/signup" component={SignupPage} />
          <Route exact path="/paywall" component={PaywallPage} />

          {/* Protected Tab Routes */}
          <Route path="/tabs">
            <AuthGuard>
              <ProtectedTabs />
            </AuthGuard>
          </Route>

          {/* Default Route */}
          <Route exact path="/">
            <DefaultRedirect />
          </Route>
        </Switch>
      </IonReactRouter>
    </IonApp>
  );
}

// ============================================
// DEFAULT REDIRECT COMPONENT
// ============================================

const DefaultRedirect: React.FC = () => {
  const { isAuthenticated } = useAuthStore();
  const hasActiveSubscription = useHasActiveSubscription();

  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }

  if (!hasActiveSubscription) {
    return <Redirect to="/paywall" />;
  }

  return <Redirect to="/tabs/home" />;
};

export default App;
