import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import ExplorerPage from './pages/ExplorerPage';
import LoginPage from './pages/LoginPage';
import TracePage from './pages/TracePage';
function Protected({ children, admin = false }: { children: JSX.Element; admin?: boolean }) { const { user } = useAuth(); if (!user) return <Navigate to="/login" replace />; if (admin && user.role !== 'ADMIN') return <Navigate to="/dashboard" replace />; return children; }
export default function App() { return <Routes><Route element={<Layout />}><Route path="/" element={<Navigate to="/trace" replace />} /><Route path="/trace" element={<TracePage />} /><Route path="/trace/:batchCode" element={<TracePage />} /><Route path="/login" element={<LoginPage />} /><Route path="/dashboard" element={<Protected><DashboardPage /></Protected>} /><Route path="/explorer" element={<Protected admin><ExplorerPage /></Protected>} /><Route path="*" element={<Navigate to="/trace" replace />} /></Route></Routes>; }
