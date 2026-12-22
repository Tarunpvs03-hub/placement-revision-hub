import { useEffect, useState } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthPage } from './pages/AuthPage';
import { HubPage } from './pages/HubPage';

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();

function RootRouter() {
  const { user, loading } = useAuth();
  const [slowWakeup, setSlowWakeup] = useState(false);

  useEffect(() => {
    if (!loading) {
      setSlowWakeup(false);
      return;
    }
    const timer = window.setTimeout(() => setSlowWakeup(true), 3000);
    return () => window.clearTimeout(timer);
  }, [loading]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 bg-slate-50 px-4 text-center text-sm text-slate-500">
        <span>Loading Placement Revision Hub...</span>
        {slowWakeup && (
          <span className="text-xs text-slate-400">
            Waking up the backend server — free-tier cold starts can take up to 30 seconds.
          </span>
        )}
      </div>
    );
  }

  return user ? <HubPage /> : <AuthPage />;
}

export function App() {
  const appTree = (
    <AuthProvider>
      <RootRouter />
    </AuthProvider>
  );

  if (!GOOGLE_CLIENT_ID) {
    return appTree;
  }

  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      {appTree}
    </GoogleOAuthProvider>
  );
}

export default App;
