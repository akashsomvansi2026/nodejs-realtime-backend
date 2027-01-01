import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './core/auth/AuthContext.jsx';
import { ProtectedRoute } from './core/auth/ProtectedRoute.jsx';
import { LandingPage } from './features/landing/pages/LandingPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';
import { InfoPage } from './pages/InfoPage.jsx';
import { FamilyPage } from './features/family/FamilyPage.jsx';
import { DevicesPage } from "./features/devices/DevicesPage.jsx";
import { TrackerPage } from "./features/devices/TrackerPage.jsx";
import { ChatPage } from './pages/ChatPage.jsx';
import { useTheme } from './hooks/useTheme.js';

const routerBasename =
  import.meta.env.BASE_URL && import.meta.env.BASE_URL !== '/'
    ? import.meta.env.BASE_URL.replace(/\/$/, '')
    : undefined;

function App() {
  const { theme, toggleTheme } = useTheme();

  return (
    <AuthProvider>
      <BrowserRouter basename={routerBasename}>
        <Routes>
          <Route path="/" element={<LandingPage theme={theme} onToggleTheme={toggleTheme} />} />
          <Route path="/login" element={<LoginPage theme={theme} onToggleTheme={toggleTheme} />} />
          <Route
            path="/register"
            element={<RegisterPage theme={theme} onToggleTheme={toggleTheme} />}
          />
          <Route
            path="/privacy"
            element={<InfoPage pageKey="privacy" theme={theme} onToggleTheme={toggleTheme} />}
          />
          <Route
            path="/terms"
            element={<InfoPage pageKey="terms" theme={theme} onToggleTheme={toggleTheme} />}
          />
          <Route
            path="/contact"
            element={<InfoPage pageKey="contact" theme={theme} onToggleTheme={toggleTheme} />}
          />
          <Route
            path="/chat"
            element={
              <ProtectedRoute>
                <ChatPage theme={theme} onToggleTheme={toggleTheme} />
              </ProtectedRoute>
            }
          />
          {["/dashboard", "/family", "/onboarding"].map(path => <Route key={path} path={path} element={<ProtectedRoute><FamilyPage theme={theme} onToggleTheme={toggleTheme} /></ProtectedRoute>} />)}
          <Route path="/devices" element={<ProtectedRoute><DevicesPage theme={theme} onToggleTheme={toggleTheme}/></ProtectedRoute>} />
          <Route path="/tracker" element={<TrackerPage/>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
