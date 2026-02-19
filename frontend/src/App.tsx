import { Routes, Route } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { ResultPage } from './pages/ResultPage';
import { AdminLayout } from './pages/admin/AdminLayout';
import { SubmissionsPage } from './pages/admin/SubmissionsPage';
import { SubmissionDetailPage } from './pages/admin/SubmissionDetailPage';
import { EmailsPage } from './pages/admin/EmailsPage';
import { AIUsagePage } from './pages/admin/AIUsagePage';
import { LoginPage } from './pages/admin/LoginPage';
import './index.css';

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/result/:id" element={<ResultPage />} />
      <Route path="/admin/login" element={<LoginPage />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<SubmissionsPage />} />
        <Route path="submissions/:id" element={<SubmissionDetailPage />} />
        <Route path="emails" element={<EmailsPage />} />
        <Route path="ai-usage" element={<AIUsagePage />} />
      </Route>
    </Routes>
  );
}

export default App;
