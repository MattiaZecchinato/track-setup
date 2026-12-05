import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import AuthPage from "./pages/AuthPage";
import CarDetailPage from "./pages/CarDetailPage";
import CarsPage from "./pages/CarsPage";
import ProfilePage from "./pages/ProfilePage";
import RequireUser from "./components/RequireUser";
import TrackDetailPage from "./pages/TrackDetailPage";
import TracksPage from "./pages/TracksPage";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Navigate to="/circuiti" replace />} />
        <Route path="/circuiti" element={<TracksPage />} />
        <Route path="/circuiti/:slug" element={<TrackDetailPage />} />
        <Route path="/auto" element={<CarsPage />} />
        <Route path="/auto/:slug" element={<CarDetailPage />} />
        {/* key: passando da una all'altra il modulo riparte pulito, senza l'errore della precedente */}
        <Route path="/accedi" element={<AuthPage key="login" mode="login" />} />
        <Route path="/registrati" element={<AuthPage key="register" mode="register" />} />
        <Route
          path="/profilo"
          element={
            <RequireUser>
              <ProfilePage />
            </RequireUser>
          }
        />
        <Route path="*" element={<Navigate to="/circuiti" replace />} />
      </Route>
    </Routes>
  );
}
