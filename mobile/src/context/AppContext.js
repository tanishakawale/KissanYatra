import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/api';

const AppContext = createContext(null);

export const AppProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isReady, setIsReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function initAuth() {
      try {
        const { data } = await authService.getCurrentUser();
        if (data?.user) {
          const profile = await authService.getProfile(data.user.id);
          if (isMounted) setUser(profile);
        }
      } catch (err) {
        console.warn('Init auth warning:', err);
      } finally {
        if (isMounted) setIsReady(true);
      }
    }

    initAuth();

    let profileTimer;
    let revision = 0;
    const { data: authListener } = authService.onAuthStateChange(
      (event, session) => {
        if (!isMounted) return;
        const request = ++revision;
        clearTimeout(profileTimer);
        if (!session?.user) {
          setUser((prev) => (prev?.id === 'demo-farmer-id' ? prev : null));
        } else {
          profileTimer = setTimeout(async () => {
            const profile = await authService.getProfile(session.user.id);
            if (isMounted && revision === request) setUser(profile);
          }, 0);
        }
      }
    );

    return () => {
      isMounted = false;
      clearTimeout(profileTimer);
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  const continueAsGuest = () => {
    setUser({
      id: 'demo-farmer-id',
      name: 'Guest farmer',
      email: '',
      phone: '',
    });
    setError(null);
  };

  const login = async (email, password) => {
    setIsLoading(true);
    setError(null);
    try {
      const profile = await authService.signIn({ email, password });
      if (!profile) {
        setError('Could not load your profile from database.');
        setIsLoading(false);
        return false;
      }
      setUser(profile);
      setIsLoading(false);
      return true;
    } catch (err) {
      setError(err.message || 'Login failed.');
      setIsLoading(false);
      return false;
    }
  };

  const register = async ({ name, email, password, phone }) => {
    setIsLoading(true);
    setError(null);
    try {
      const profile = await authService.signUp({ name, email, password, phone });
      setUser(profile);
      setIsLoading(false);
      return true;
    } catch (err) {
      setError(err.message || 'Registration failed.');
      setIsLoading(false);
      return false;
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await authService.signOut();
    } catch (_) {}
    setUser(null);
    setIsLoading(false);
  };

  const clearError = () => setError(null);

  return (
    <AppContext.Provider
      value={{
        user,
        isReady,
        isLoading,
        error,
        continueAsGuest,
        login,
        register,
        logout,
        clearError,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useAppState = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppState must be used within an AppProvider');
  }
  return context;
};
