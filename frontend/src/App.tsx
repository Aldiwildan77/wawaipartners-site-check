import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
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

/** Strips the /admin prefix and redirects — handles old bookmarked /admin/* URLs on the admin domain. */
function StripAdminPrefix() {
  const location = useLocation();
  const newPath = location.pathname.replace(/^\/admin/, '') || '/';
  return <Navigate to={newPath + location.search + location.hash} replace />;
}

function App() {
  if (isAdminDomain()) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<AdminLayout />}>
          <Route index element={<SubmissionsPage />} />
          <Route path="submissions/:id" element={<SubmissionDetailPage />} />
          <Route path="emails" element={<EmailsPage />} />
          <Route path="ai-usage" element={<AIUsagePage />} />
          <Route path="queues" element={<QueuesPage />} />
          <Route path="queues/:queueName/jobs/:jobId" element={<QueueJobDetailPage />} />
          <Route path="url-lists" element={<URLListPage />} />
          <Route path="totp-setup" element={<SetupTOTPPage />} />
        </Route>
        {/* Backward compat: redirect old /admin/* URLs to their unprefixed equivalents */}
        <Route path="/admin" element={<Navigate to="/" replace />} />
        <Route path="/admin/*" element={<StripAdminPrefix />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/result/:id" element={<ResultPage />} />
      <Route path="/share/:id" element={<ShareResultPage />} />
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
    </Routes>
  );
}

export default App;
