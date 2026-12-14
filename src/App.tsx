import { Redirect, Route } from 'react-router-dom';
import { IonApp, IonRouterOutlet, IonSpinner, setupIonicReact } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './lib/firebase';
import { isFirstWorkout } from './lib/workouts';
import { hasCompletedFitnessOnboarding } from './lib/fitness-profile';
import SignUp from './pages/SignUp';
import EmailSignUp from './pages/EmailSignUp';
import Login from './pages/Login';
import Home from './pages/Home';
import Workout from './pages/Workout';
import AICoach from './pages/AICoach';
import Profile from './pages/Profile';
import AddExercise from './pages/AddExercise';
import CreateExercise from './pages/CreateExercise';
import ExerciseDetail from './pages/ExerciseDetail';
import ExerciseInfo from './pages/ExerciseInfo';
import FirstExerciseCongrats from './pages/FirstExerciseCongrats';
import Onboarding from './pages/Onboarding';
import Preferences from './pages/Preferences';
import { NavigationProvider } from './lib/navigation-context';
import { PreferencesProvider } from './lib/preferences-context';
import { PaywallProvider } from './lib/paywall-context';
import SplashScreen from './components/SplashScreen';

/* Core CSS required for Ionic components to work properly */
import '@ionic/react/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';

/* Optional CSS utils that can be commented out */
import '@ionic/react/css/padding.css';
import '@ionic/react/css/float-elements.css';
import '@ionic/react/css/text-alignment.css';
import '@ionic/react/css/text-transformation.css';
import '@ionic/react/css/flex-utils.css';
import '@ionic/react/css/display.css';

/* Theme variables */
import './theme/variables.css';

setupIonicReact({
  mode: 'ios',
  animated: false, // Disable default Ionic animations
});

// Component to handle auth-based redirect
const AuthRedirect: React.FC = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setIsAuthenticated(!!user);
      if (user) {
        // Check if user has completed fitness profile onboarding
        const hasCompletedProfile = await hasCompletedFitnessOnboarding(user.uid);
        // Also check if they have workouts (for backwards compatibility with existing users)
        const isFirstTime = await isFirstWorkout(user.uid);
        // User needs onboarding if they haven't completed fitness profile AND have no workouts
        setNeedsOnboarding(!hasCompletedProfile && isFirstTime);
      }
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (isLoading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        backgroundColor: 'var(--bg-primary)',
      }}>
        <IonSpinner name="crescent" color="primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Redirect to="/signup" />;
  }

  return <Redirect to={needsOnboarding ? '/onboarding' : '/home'} />;
};

// Wrapper component to provide user context for paywall
const AppWithPaywall: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (isLoading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        backgroundColor: 'var(--bg-primary)',
      }}>
        <IonSpinner name="crescent" color="primary" />
      </div>
    );
  }

  return (
    <PaywallProvider userId={user?.uid}>
      {children}
    </PaywallProvider>
  );
};

const App: React.FC = () => {
  const [showSplash, setShowSplash] = useState(true);

  return (
    <PreferencesProvider>
      {showSplash && (
        <SplashScreen onFinish={() => setShowSplash(false)} />
      )}
      <IonApp>
        <IonReactRouter>
          <NavigationProvider>
            <AppWithPaywall>
              <IonRouterOutlet animation={undefined}>
                <Route exact path="/signup">
                  <SignUp />
                </Route>
                <Route exact path="/signup/email">
                  <EmailSignUp />
                </Route>
                <Route exact path="/login">
                  <Login />
                </Route>
                <Route exact path="/home">
                  <Home />
                </Route>
                <Route exact path="/workout">
                  <Workout />
                </Route>
                <Route exact path="/ai-coach">
                  <AICoach />
                </Route>
                <Route exact path="/profile">
                  <Profile />
                </Route>
                <Route exact path="/add-exercise">
                  <AddExercise />
                </Route>
                <Route exact path="/create-exercise">
                  <CreateExercise />
                </Route>
                <Route exact path="/exercise/:exerciseId">
                  <ExerciseDetail />
                </Route>
                <Route exact path="/exercise-info/:exerciseId">
                  <ExerciseInfo />
                </Route>
                <Route exact path="/first-exercise-congrats">
                  <FirstExerciseCongrats />
                </Route>
                <Route exact path="/onboarding">
                  <Onboarding />
                </Route>
                <Route exact path="/preferences">
                  <Preferences />
                </Route>
                <Route exact path="/">
                  <AuthRedirect />
                </Route>
              </IonRouterOutlet>
            </AppWithPaywall>
          </NavigationProvider>
        </IonReactRouter>
      </IonApp>
    </PreferencesProvider>
  );
};

export default App;
