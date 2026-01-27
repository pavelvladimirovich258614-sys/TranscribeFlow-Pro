/// <reference lib="dom" />
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Clock, CheckCircle, AlertCircle, Loader2,
  FileText, Search, List, Calendar
} from 'lucide-react';
import { getTasks, TranscriptionTask } from '../services/taskService';

export const TaskListPage: React.FC = () => {
  const [tasks, setTasks] = useState<TranscriptionTask[]>([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    // Refresh tasks from storage on mount
    setTasks(getTasks());
  }, []);

  const filteredTasks = tasks.filter(task => {
    const matchesSearch = task.title.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === 'all' ? true : task.status === filter;
    return matchesSearch && matchesFilter;
  });

  const getStatusBadge = (status: string) => {
    const badges: Record<string, { bg: string; text: string; icon: React.ReactNode }> = {
      pending: { bg: 'bg-yellow-500/10', text: 'text-yellow-400', icon: <Clock className="w-4 h-4" /> },
      processing: { bg: 'bg-blue-500/10', text: 'text-blue-400', icon: <Loader2 className="w-4 h-4 animate-spin" /> },
      completed: { bg: 'bg-green-500/10', text: 'text-green-400', icon: <CheckCircle className="w-4 h-4" /> },
      failed: { bg: 'bg-red-500/10', text: 'text-red-400', icon: <AlertCircle className="w-4 h-4" /> },
    };
    return badges[status] || badges.pending;
  };

  return (
    <div className="h-full flex flex-col max-w-5xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
           <List className="w-6 h-6 text-blue-500"/> Мои задачи
        </h1>
        <Link 
          to="/transcribe"
          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors font-medium text-sm"
        >
          + Новая транскрибация
        </Link>
      </div>

      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-500" />
          <input
            type="text"
            placeholder="Поиск по названию..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-blue-500"
        >
          <option value="all">Все статусы</option>
          <option value="pending">Ожидание</option>
          <option value="processing">Обработка</option>
          <option value="completed">Готово</option>
          <option value="failed">Ошибка</option>
        </select>
      </div>

      {filteredTasks.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-slate-500 border border-slate-800 rounded-2xl bg-slate-900/50">
          <FileText className="w-16 h-16 mb-4 opacity-20" />
          <p className="text-lg">Задач пока нет</p>
          <p className="text-sm mt-1 opacity-70">Начните новую транскрибацию</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => {
            const badge = getStatusBadge(task.status);
            return (
              <Link
                key={task.id}
                to={`/tasks/${task.id}`}
                className="block bg-slate-800/50 border border-slate-700/50 hover:border-slate-600 hover:bg-slate-800 rounded-xl p-4 transition-all group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-slate-700 flex items-center justify-center flex-shrink-0 text-slate-400 group-hover:text-white transition-colors">
                        <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-medium text-white truncate pr-4">{task.title}</h3>
                      <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
                        <span className="flex items-center gap-1">
                           <Calendar className="w-3 h-3"/> {new Date(task.createdAt).toLocaleDateString()}
                        </span>
                        <span>•</span>
                        <span className="uppercase">{task.type}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border border-transparent ${badge.bg} ${badge.text}`}>
                    {badge.icon}
                    <span className="text-sm font-medium capitalize">
                        {task.status === 'pending' ? 'Ожидание' : 
                         task.status === 'processing' ? 'Обработка' : 
                         task.status === 'completed' ? 'Готово' : 'Ошибка'}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
};