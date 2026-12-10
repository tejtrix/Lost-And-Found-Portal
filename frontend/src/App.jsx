import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LostFoundProvider } from './context/LostFoundContext';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { ReportLost } from './pages/ReportLost';
import { ReportFound } from './pages/ReportFound';
import { Detective } from './pages/Detective';
import { RecoveryTracker } from './pages/RecoveryTracker';
import { ItemDetails } from './pages/ItemDetails';

export default function App() {
  return (
    <LostFoundProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="report-lost" element={<ReportLost />} />
            <Route path="report-found" element={<ReportFound />} />
            <Route path="detective" element={<Detective />} />
            <Route path="recovery" element={<RecoveryTracker />} />
            <Route path="items/:id" element={<ItemDetails />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </LostFoundProvider>
  );
}
