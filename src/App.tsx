import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { LeadDashboardPage } from "./pages/LeadDashboardPage";
import { LeadDetailPage } from "./pages/LeadDetailPage";

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<LeadDashboardPage />} />
        <Route path="/leads/:id" element={<LeadDetailPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
