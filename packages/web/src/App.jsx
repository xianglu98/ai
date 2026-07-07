import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from './store/auth.js';

const MainLayout = lazy(() => import('./layouts/MainLayout.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Contacts = lazy(() => import('./pages/Contacts.jsx'));
const Chat = lazy(() => import('./pages/Chat.jsx'));
const Calls = lazy(() => import('./pages/Calls.jsx'));
const Meetings = lazy(() => import('./pages/Meetings.jsx'));
const MeetingRoom = lazy(() => import('./pages/MeetingRoom.jsx'));
const External = lazy(() => import('./pages/External.jsx'));
const AuditLogs = lazy(() => import('./pages/AuditLogs.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Stats = lazy(() => import('./pages/Stats.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));

function PageFallback() {
  return <div className="page-loading" aria-label="loading" />;
}

function RequireAuth({ children }) {
  const token = useAuthStore((s) => s.token);
  const location = useLocation();
  if (!token) return <Navigate to="/login" state={{ from: location }} replace />;
  return children;
}

function RequireRole({ children, roles }) {
  const user = useAuthStore((s) => s.user);
  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          {/* 会议室独立全屏路由 (带鉴权, 不套 MainLayout) */}
          <Route path="/meeting/:id" element={<RequireAuth><MeetingRoom /></RequireAuth>} />
          <Route path="/" element={<RequireAuth><MainLayout /></RequireAuth>}>
            <Route index element={<Dashboard />} />
            <Route path="profile" element={<Profile />} />
            <Route path="contacts" element={<Contacts />} />
            <Route path="chat" element={<Chat />} />
            <Route path="chat/:groupId" element={<Chat />} />
            <Route path="calls" element={<Calls />} />
            <Route path="meetings" element={<Meetings />} />
            <Route path="external" element={<External />} />
            <Route path="stats" element={<Stats />} />
            <Route path="audit" element={<RequireRole roles={['AUDITOR', 'ADMIN']}><AuditLogs /></RequireRole>} />
            <Route path="admin" element={<RequireRole roles={['ADMIN']}><Admin /></RequireRole>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
