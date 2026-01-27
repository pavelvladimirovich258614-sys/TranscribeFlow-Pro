import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { MessageSquare, Mic, Volume2, LogOut, User, List } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export const Sidebar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/chat', icon: MessageSquare, label: 'AI Чат' },
    { to: '/transcribe', icon: Mic, label: 'Транскрибация' },
    { to: '/tasks', icon: List, label: 'Мои задачи' },
    { to: '/speech', icon: Volume2, label: 'Синтез речи' },
  ];

  return (
    <aside className="w-20 lg:w-64 border-r border-slate-800 bg-[#0f172a] flex flex-col flex-shrink-0 transition-all duration-300">
      <div className="p-6 flex items-center justify-center lg:justify-start space-x-3 h-20 border-b border-slate-800">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
             <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-white">
               <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
             </svg>
        </div>
        <h1 className="text-xl font-bold text-white hidden lg:block tracking-tight">TranscribeFlow</h1>
      </div>

      <nav className="flex-1 py-6 px-3 space-y-2">
        {navItems.map((item) => (
            <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
                `w-full flex items-center space-x-3 px-3 py-3 rounded-xl transition-all group ${
                isActive
                    ? 'bg-blue-600/10 text-blue-400'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                }`
            }
            >
            {({ isActive }) => (
                <>
                <div className={`p-2 rounded-lg ${isActive ? 'bg-blue-600/20' : 'bg-slate-800 group-hover:bg-slate-700'}`}>
                    <item.icon className="w-5 h-5" />
                </div>
                <span className="font-medium hidden lg:block">{item.label}</span>
                </>
            )}
            </NavLink>
        ))}
      </nav>

      {/* User Section */}
      <div className="p-4 border-t border-slate-800">
        <div className="flex items-center gap-3 px-4 py-3 mb-2 justify-center lg:justify-start">
          <div className="w-8 h-8 bg-slate-700 rounded-full flex items-center justify-center">
            <User className="w-4 h-4 text-slate-300" />
          </div>
          <span className="text-slate-300 text-sm hidden lg:block">{user}</span>
        </div>
        
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center lg:justify-start gap-3 px-4 py-3 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors"
        >
          <LogOut className="w-5 h-5" />
          <span className="hidden lg:block">Выйти</span>
        </button>
      </div>

      <div className="p-4 hidden lg:block">
         <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl p-4 text-center">
           <p className="text-xs font-semibold text-white mb-1">TranscribeFlow Pro</p>
           <p className="text-[10px] text-blue-100">Безлимитный бюджет размышления</p>
         </div>
      </div>
    </aside>
  );
};