import { useEffect } from 'react';
import { IonApp, IonRouterOutlet, IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel, IonSpinner } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { Route, Redirect } from 'react-router-dom';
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

// ============================================
// MAIN APP COMPONENT
// ============================================

function App() {
  const { initialize, isLoading, isAuthenticated } = useAuthStore();
  const hasActiveSubscription = useHasActiveSubscription();

  // Initialize auth on app load
  useEffect(() => {
    initialize();
  }, [initialize]);

  // Show loading spinner during initialization
  if (isLoading) {
    return (
      <IonApp>
        <div className="flex items-center justify-center min-h-screen">
          <IonSpinner name="crescent" />
        </div>
      </IonApp>
    );
  }

  return (
    <IonApp>
      <IonReactRouter>
        <IonRouterOutlet>
          {/* Auth Routes */}
          <Route exact path="/login" component={LoginPage} />
          <Route exact path="/signup" component={SignupPage} />
          <Route exact path="/paywall" component={PaywallPage} />

          {/* Protected Routes with Tab Navigation */}
          <Route path="/tabs">
            {!isAuthenticated ? (
              <Redirect to="/login" />
            ) : !hasActiveSubscription ? (
              <Redirect to="/paywall" />
            ) : (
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
                    <IonLabel>AI Coach</IonLabel>
                  </IonTabButton>

                  <IonTabButton tab="profile" href="/tabs/profile">
                    <IonIcon icon={person} />
                    <IonLabel>Profile</IonLabel>
                  </IonTabButton>
                </IonTabBar>
              </IonTabs>
            )}
          </Route>

          {/* Default Route */}
          <Route exact path="/">
            {isAuthenticated ? (
              hasActiveSubscription ? (
                <Redirect to="/tabs/home" />
              ) : (
                <Redirect to="/paywall" />
              )
            ) : (
              <Redirect to="/login" />
            )}
          </Route>
        </IonRouterOutlet>
      </IonReactRouter>
    </IonApp>
  );
}

export default App;
