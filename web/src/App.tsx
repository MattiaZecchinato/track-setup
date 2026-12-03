import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import CarDetailPage from "./pages/CarDetailPage";
import CarsPage from "./pages/CarsPage";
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
        <Route path="*" element={<Navigate to="/circuiti" replace />} />
      </Route>
    </Routes>
  );
}
