import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import DashboardReportPage from './pages/DashboardReportPage';
import DashboardVisualPage from './pages/DashboardVisualPage';
import ExplorerPage from './pages/ExplorerPage';
import ExplorerReportPage from './pages/ExplorerReportPage';
import ExplorerVisualPage from './pages/ExplorerVisualPage';
import LoginPage from './pages/LoginPage';
import TracePage from './pages/TracePage';
import TraceReportPage from './pages/TraceReportPage';
import AuditLogPage from './pages/AuditLogPage';
import MiningAnalyticsPage from './pages/MiningAnalyticsPage';
import BlockchainHealthPage from './pages/BlockchainHealthPage';
import TransactionVerificationPage from './pages/TransactionVerificationPage';
import Web3Page from './pages/Web3Page';
function Protected({ children, admin = false }: { children: JSX.Element; admin?: boolean }) { const { user } = useAuth(); if (!user) return <Navigate to="/login" replace />; if (admin && user.role !== 'ADMIN') return <Navigate to="/dashboard" replace />; return children; }
export default function App() { return <Routes><Route element={<Layout />}><Route path="/" element={<Navigate to="/trace" replace />} /><Route path="/trace" element={<TraceReportPage />} /><Route path="/trace/:batchCode" element={<TraceReportPage />} /><Route path="/verify-transaction" element={<TransactionVerificationPage />} /><Route path="/login" element={<LoginPage />} /><Route path="/dashboard" element={<Protected><DashboardVisualPage /></Protected>} /><Route path="/dashboard-full" element={<Protected><DashboardReportPage /></Protected>} /><Route path="/legacy-dashboard" element={<Protected><DashboardPage /></Protected>} /><Route path="/explorer" element={<Protected admin><ExplorerVisualPage /></Protected>} /><Route path="/audit-logs" element={<Protected admin><AuditLogPage /></Protected>} /><Route path="/mining-analytics" element={<Protected admin><MiningAnalyticsPage /></Protected>} /><Route path="/blockchain-health" element={<Protected admin><BlockchainHealthPage /></Protected>} /><Route path="/legacy-explorer" element={<Protected admin><ExplorerPage /></Protected>} /><Route path="/web3" element={<Web3Page />} /><Route path="*" element={<Navigate to="/trace" replace />} /></Route></Routes>; }
