import { createContext, useContext, useState, useRef, useEffect, ReactNode } from 'react';

type NavigationDirection = 'forward' | 'back' | 'none';

interface NavigationContextType {
  direction: NavigationDirection;
  setDirection: (dir: NavigationDirection) => void;
  navigateWithDirection: (
    currentPath: string,
    targetPath: string,
    navigate: (path: string) => void
  ) => void;
}

const NavigationContext = createContext<NavigationContextType | null>(null);

// Order of tabs for determining slide direction
const TAB_ORDER = ['/workout', '/home', '/ai-coach', '/profile'];

export const NavigationProvider = ({ children }: { children: ReactNode }) => {
  const [direction, setDirection] = useState<NavigationDirection>('none');
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Apply CSS class to router outlet based on direction
  useEffect(() => {
    const routerOutlet = document.querySelector('ion-router-outlet');
    if (routerOutlet) {
      // Remove classes first
      routerOutlet.classList.remove('nav-forward', 'nav-back');

      // Force reflow to reset animation
      void (routerOutlet as HTMLElement).offsetWidth;

      // Add new class
      if (direction === 'forward') {
        routerOutlet.classList.add('nav-forward');
      } else if (direction === 'back') {
        routerOutlet.classList.add('nav-back');
      }
    }
  }, [direction]);

  const navigateWithDirection = (
    currentPath: string,
    targetPath: string,
    navigate: (path: string) => void
  ) => {
    // Don't animate if same page
    if (currentPath === targetPath) return;

    const currentIndex = TAB_ORDER.indexOf(currentPath);
    const targetIndex = TAB_ORDER.indexOf(targetPath);

    // Clear any existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Remove existing classes before setting new direction
    const routerOutlet = document.querySelector('ion-router-outlet');
    if (routerOutlet) {
      routerOutlet.classList.remove('nav-forward', 'nav-back');
    }

    // Determine direction based on tab position
    let newDirection: NavigationDirection = 'none';
    if (targetIndex > currentIndex && currentIndex !== -1 && targetIndex !== -1) {
      newDirection = 'forward';
    } else if (targetIndex < currentIndex && currentIndex !== -1 && targetIndex !== -1) {
      newDirection = 'back';
    }

    // Set direction before navigation
    setDirection(newDirection);

    // Small delay to ensure class is applied before navigation
    requestAnimationFrame(() => {
      navigate(targetPath);
    });

    // Reset direction after animation
    timeoutRef.current = setTimeout(() => {
      setDirection('none');
    }, 250);
  };

  return (
    <NavigationContext.Provider value={{ direction, setDirection, navigateWithDirection }}>
      {children}
    </NavigationContext.Provider>
  );
};

export const useNavigation = () => {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigation must be used within NavigationProvider');
  }
  return context;
};
