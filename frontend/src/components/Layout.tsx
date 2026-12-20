import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';

export default function Layout() {
  const { user, logout } = useAuth();
  return <div className="min-h-screen bg-slate-50 text-slate-800"><header className="border-b bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4"><Link to="/trace" className="text-xl font-bold tracking-tight text-navy">Agri<span className="text-blue-600">Trace</span></Link><nav className="flex items-center gap-5 text-sm font-medium"><NavLink className={({ isActive }) => isActive ? 'text-blue-700' : 'text-slate-500'} to="/trace">Truy xuất</NavLink>{user && <><NavLink className={({ isActive }) => isActive ? 'text-blue-700' : 'text-slate-500'} to="/dashboard">Quản lý</NavLink>{user.role === 'ADMIN' && <NavLink className={({ isActive }) => isActive ? 'text-blue-700' : 'text-slate-500'} to="/explorer">Explorer</NavLink>}</>}{user ? <button onClick={logout} className="rounded-lg border px-3 py-1.5 text-slate-600 hover:bg-slate-100">Đăng xuất</button> : <NavLink to="/login" className="rounded-lg bg-navy px-3 py-1.5 text-white">Đăng nhập</NavLink>}</nav></div></header><main className="mx-auto max-w-7xl px-5 py-8"><Outlet /></main><footer className="border-t bg-white py-6 text-center text-xs text-slate-400">AgriTrace · Blockchain traceability demo</footer></div>;
}
