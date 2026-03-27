import { Routes, Route, Navigate } from 'react-router-dom';
import { HandyBorderFilter } from './components/HandyBorderFilter';
import { HomePage } from './pages/HomePage';
import { ResultPage } from './pages/ResultPage';
import { ShareResultPage } from './pages/ShareResultPage';
import { AdminLayout } from './pages/admin/AdminLayout';
import { SubmissionsPage } from './pages/admin/SubmissionsPage';
import { SubmissionDetailPage } from './pages/admin/SubmissionDetailPage';
import { EmailsPage } from './pages/admin/EmailsPage';
import { AIUsagePage } from './pages/admin/AIUsagePage';
import { QueuesPage } from './pages/admin/QueuesPage';
import { QueueJobDetailPage } from './pages/admin/QueueJobDetailPage';
import { URLListPage } from './pages/admin/URLListPage';
import { LoginPage } from './pages/admin/LoginPage';
import { SetupTOTPPage } from './pages/admin/SetupTOTPPage';
import { isAdminDomain } from './config/domains';
import './index.css';

/** Returns shared admin routes as a fragment — must be called as {adminRoutes()}, not <AdminRoutes />,
 *  so React Router sees the Fragment directly and registers the routes. */
function adminRoutes() {
  return (
    <>
      <Route path="/admin/login" element={<LoginPage />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<SubmissionsPage />} />
        <Route path="submissions/:id" element={<SubmissionDetailPage />} />
        <Route path="emails" element={<EmailsPage />} />
        <Route path="ai-usage" element={<AIUsagePage />} />
        <Route path="queues" element={<QueuesPage />} />
        <Route path="queues/:queueName/jobs/:jobId" element={<QueueJobDetailPage />} />
        <Route path="url-lists" element={<URLListPage />} />
        <Route path="totp-setup" element={<SetupTOTPPage />} />
      </Route>
    </>
  );
}

function App() {
  if (isAdminDomain()) {
    return (
      <>
        <HandyBorderFilter />
        <Routes>
        {/* Root redirects to /admin on the admin domain */}
        <Route path="/" element={<Navigate to="/admin" replace />} />
        {adminRoutes()}
        </Routes>
      </>
    );
  }

  return (
    <>
      <HandyBorderFilter />
      <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/result/:id" element={<ResultPage />} />
      <Route path="/share/:id" element={<ShareResultPage />} />
      {adminRoutes()}
      </Routes>
    </>
  );
}

export default App;
