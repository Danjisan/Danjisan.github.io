import { lazy, Suspense, useEffect } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import Header from "./components/Header";
import HomePage from "./pages/HomePage";
import AboutPage from "./pages/AboutPage";
import RoadmapPage from "./pages/RoadmapPage";
import ContactPage from "./pages/ContactPage";
import FeedbackPage from "./pages/FeedbackPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import AuthConfirmPage from "./pages/AuthConfirmPage";
import PrivacyPage from "./pages/legal/PrivacyPage";
import CookiesPage from "./pages/legal/CookiesPage";
import TermsPage from "./pages/legal/TermsPage";
import QuestionsPage from "./pages/admin/QuestionsPage";
import TeachersPage from "./pages/admin/TeachersPage";
import LessonsWorldPage from "./pages/LessonsWorldPage";
import FreeCircuitPage from "./pages/lessons/FreeCircuitPage";
import LessonPage from "./pages/lessons/LessonPage";
import NotFoundPage from "./pages/NotFoundPage";
import { documentTitle } from "./content/sitePages";
import UnsentNotes from "./pages/lessons/notes/UnsentNotes";

const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const LobbyPage = lazy(() => import("./pages/LobbyPage"));
const GamePage = lazy(() => import("./pages/GamePage"));

// Pagină de teste. `import.meta.env.DEV` e true doar la `npm run dev`;
// în build-ul public (GitHub Pages) ruta dispare și modulul nu e inclus.
const ProjectsPage = import.meta.env.DEV
  ? lazy(() => import("./pages/ProjectsPage"))
  : null;
// Intro-ul fasolei singur, pentru potrivit cadrele
const GardenProbe = import.meta.env.DEV
  ? lazy(() => import("./pages/lessons/templates/garden/intro/GardenProbe"))
  : null;

// Harta Lumii Online, cu date de exemplu
const MapProba = import.meta.env.DEV
  ? lazy(() => import("./pages/online/map/MapProbaPage"))
  : null;

// Scenele din întrebările Lumii Online, de încercat
const Scenes = import.meta.env.DEV
  ? lazy(() => import("./pages/online/scenes/ScenesPage"))
  : null;

// Probele „Primul circuit” în 3D, tot doar la `npm run dev`.
const ProbaRoutes = import.meta.env.DEV
  ? lazy(() => import("./pages/lessons/templates/circuit3d/ProbaRoutes"))
  : null;

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = documentTitle(pathname);
  }, [pathname]);

  return (
    <div className="app-shell">
      <Header />
      <main className="app-main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/despre" element={<AboutPage />} />
          <Route path="/roadmap" element={<RoadmapPage />} />
          {ProjectsPage ? (
            <Route
              path="/proiecte"
              element={
                <Suspense fallback={null}>
                  <ProjectsPage />
                </Suspense>
              }
            />
          ) : null}
          {ProbaRoutes ? (
            <Route
              path="/proba/*"
              element={
                <Suspense fallback={null}>
                  <ProbaRoutes />
                </Suspense>
              }
            />
          ) : null}
          {GardenProbe ? (
            <Route
              path="/proba/gradina"
              element={
                <Suspense fallback={null}>
                  <GardenProbe />
                </Suspense>
              }
            />
          ) : null}
          {MapProba ? (
            <Route
              path="/proba/harta"
              element={
                <Suspense fallback={null}>
                  <MapProba />
                </Suspense>
              }
            />
          ) : null}
          {Scenes ? (
            <Route
              path="/proba/scene"
              element={
                <Suspense fallback={null}>
                  <Scenes />
                </Suspense>
              }
            />
          ) : null}
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/feedback" element={<FeedbackPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/cookies" element={<CookiesPage />} />
          <Route path="/termeni" element={<TermsPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/auth/confirm" element={<AuthConfirmPage />} />
          <Route path="/profil" element={<Suspense fallback={null}><ProfilePage /></Suspense>} />
          <Route path="/admin/intrebari" element={<QuestionsPage />} />
          <Route path="/admin/profesori" element={<TeachersPage />} />
          <Route path="/lobby" element={<Suspense fallback={null}><LobbyPage /></Suspense>} />
          <Route path="/joc/:sessionId" element={<Suspense fallback={null}><GamePage /></Suspense>} />
          <Route path="/lectii" element={<LessonsWorldPage />} />
          <Route path="/lectii/capitol/*" element={<LessonsWorldPage />} />
          <Route path="/lectii/circuitul-tau" element={<FreeCircuitPage />} />
          <Route path="/lectii/:slug" element={<LessonPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      {pathname.startsWith("/lectii") && <UnsentNotes />}
      <footer className="app-footer">
        <p>© {new Date().getFullYear()} ColabMe · site în construcție</p>
        <nav className="footer-legal" aria-label="Legal">
          <Link to="/privacy">Confidențialitate</Link>
          <Link to="/cookies">Cookies</Link>
          <Link to="/termeni">Termeni</Link>
          <Link to="/contact">Contact</Link>
        </nav>
      </footer>
    </div>
  );
}
