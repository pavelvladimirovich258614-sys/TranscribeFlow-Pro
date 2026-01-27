/// <reference lib="dom" />
import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Download, FileText, ArrowLeft, RefreshCw, 
  CheckCircle, Loader2, AlertCircle, Copy, File, Clock, Calendar
} from 'lucide-react';
import { getTaskById, TranscriptionTask } from '../services/taskService';
import { CONFIG } from '../config';

export const TaskResultPage: React.FC = () => {
  const { taskId } = useParams<{ taskId: string }>();
  const navigate = useNavigate();
  const [task, setTask] = useState<TranscriptionTask | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!taskId) return;
    
    // Initial load from local storage
    const t = getTaskById(taskId);
    if (t) {
        setTask(t);
    } else {
        // If not found in local (e.g., direct link), try fetch from API
        // In a real app we would fetch here, but for now redirect
        // navigate('/tasks');
    }

    // Poll for updates if still active
    let interval: NodeJS.Timeout;
    if (t && (t.status !== 'completed' && t.status !== 'failed')) {
        interval = setInterval(async () => {
            try {
                const response = await fetch(`${CONFIG.API_BASE_URL}/api/v1/tasks/${taskId}`);
                if (response.ok) {
                    const updatedTask = await response.json();
                    setTask(prev => ({ ...prev, ...updatedTask }));
                    if (updatedTask.status === 'completed' || updatedTask.status === 'failed') {
                        clearInterval(interval);
                    }
                }
            } catch (e) {
                console.error("Polling error", e);
            }
        }, 2000);
    }

    return () => clearInterval(interval);
  }, [taskId, navigate]);

  const handleCopyText = () => {
    if (task?.result) {
      navigator.clipboard.writeText(task.result);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = (format: 'txt' | 'docx' | 'pdf') => {
    if (task?.status === 'completed') {
        // Use Backend Endpoint for file generation
        window.open(`${CONFIG.API_BASE_URL}/api/v1/tasks/${task.id}/export/${format}`, '_blank');
    }
  };

  if (!task) return null;

  return (
    <div className="h-full flex flex-col max-w-4xl mx-auto animate-fade-in">
        <button 
            onClick={() => navigate('/tasks')} 
            className="flex items-center gap-2 text-slate-400 hover:text-white mb-6 w-fit transition-colors"
        >
            <ArrowLeft className="w-4 h-4"/> Назад к списку
        </button>

        {/* Header Status Card */}
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 mb-6 shadow-xl">
            <div className="flex justify-between items-start mb-6">
                <div>
                    <h1 className="text-xl font-bold text-white mb-1 line-clamp-1">{task.title}</h1>
                    <div className="flex items-center gap-3 text-sm text-slate-400">
                        <span className="font-mono opacity-70">ID: {task.id.slice(0, 8)}...</span>
                        <span>•</span>
                        <span className="uppercase">{task.type}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1"><Calendar className="w-3 h-3"/> {new Date(task.createdAt).toLocaleDateString()}</span>
                    </div>
                </div>
                
                {/* Status Badges */}
                {task.status === 'completed' ? (
                    <div className="bg-green-500/10 text-green-400 px-3 py-1.5 rounded-lg flex items-center gap-2 border border-green-500/20 shadow-sm">
                        <CheckCircle className="w-4 h-4" /> 
                        <span className="font-medium">Готово</span>
                    </div>
                ) : task.status === 'failed' ? (
                    <div className="bg-red-500/10 text-red-400 px-3 py-1.5 rounded-lg flex items-center gap-2 border border-red-500/20 shadow-sm">
                        <AlertCircle className="w-4 h-4" /> 
                        <span className="font-medium">Ошибка</span>
                    </div>
                ) : task.status === 'pending' ? (
                    <div className="bg-yellow-500/10 text-yellow-400 px-3 py-1.5 rounded-lg flex items-center gap-2 border border-yellow-500/20 shadow-sm">
                        <Clock className="w-4 h-4 animate-pulse" /> 
                        <span className="font-medium">В очереди</span>
                    </div>
                ) : (
                    <div className="bg-blue-500/10 text-blue-400 px-3 py-1.5 rounded-lg flex items-center gap-2 border border-blue-500/20 shadow-sm">
                        <Loader2 className="w-4 h-4 animate-spin" /> 
                        <span className="font-medium capitalize">{task.status === 'downloading' ? 'Скачивание' : task.status === 'transcribing' ? 'Распознавание' : 'Обработка'}</span>
                    </div>
                )}
            </div>

            {/* Progress Bar Area */}
            {task.status !== 'completed' && task.status !== 'failed' && (
                <div className="bg-slate-900/50 rounded-xl p-4 border border-slate-700/50">
                    <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium text-blue-400 flex items-center gap-2">
                            {task.message || 'Обработка...'}
                        </span>
                        <span className="text-sm font-bold text-white">{Math.round(task.progress)}%</span>
                    </div>
                    <div className="w-full bg-slate-700 rounded-full h-2.5 overflow-hidden">
                        <div 
                            className="bg-blue-500 h-full rounded-full transition-all duration-300 ease-out"
                            style={{ width: `${Math.max(task.progress, 5)}%` }}
                        />
                    </div>
                </div>
            )}

            {/* Error Message */}
            {task.status === 'failed' && task.error && (
                <div className="mt-4 p-4 bg-red-900/20 border border-red-500/30 rounded-xl text-red-300 text-sm">
                    <strong>Ошибка:</strong> {task.error}
                </div>
            )}
            
            {/* Completion Stats */}
            {task.status === 'completed' && task.metadata && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 pt-4 border-t border-slate-700/50">
                   <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-700/50 text-center">
                       <p className="text-xs text-slate-500 mb-1">Длительность</p>
                       <p className="text-sm font-medium text-white">{Math.floor((task.metadata.duration || 0) / 60)} мин</p>
                   </div>
                   <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-700/50 text-center">
                       <p className="text-xs text-slate-500 mb-1">Платформа</p>
                       <p className="text-sm font-medium text-white capitalize">{task.metadata.platform || 'Файл'}</p>
                   </div>
                   <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-700/50 text-center">
                       <p className="text-xs text-slate-500 mb-1">Язык</p>
                       <p className="text-sm font-medium text-white uppercase">{task.metadata.language || task.settings.language}</p>
                   </div>
                   <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-700/50 text-center">
                       <p className="text-xs text-slate-500 mb-1">Слов</p>
                       <p className="text-sm font-medium text-white">{task.result ? task.result.split(' ').length : '-'}</p>
                   </div>
                </div>
            )}
        </div>

        {/* Result Area */}
        {task.status === 'completed' && task.result && (
            <div className="flex-1 flex flex-col min-h-0 animate-fade-in-up">
                {/* Actions */}
                <div className="flex flex-wrap gap-3 mb-4">
                    <button onClick={() => handleDownload('txt')} className="btn-secondary">
                        <FileText className="w-4 h-4" /> Скачать TXT
                    </button>
                    <button onClick={() => handleDownload('docx')} className="btn-secondary">
                        <File className="w-4 h-4" /> Скачать DOCX
                    </button>
                    <button onClick={() => handleDownload('pdf')} className="btn-secondary">
                        <File className="w-4 h-4" /> Скачать PDF
                    </button>
                    <button onClick={handleCopyText} className="btn-secondary ml-auto bg-blue-600/10 text-blue-400 border-blue-500/20 hover:bg-blue-600/20">
                        <Copy className="w-4 h-4" /> {copied ? 'Скопировано!' : 'Копировать текст'}
                    </button>
                </div>

                {/* Text Editor Lookalike */}
                <div className="flex-1 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col shadow-lg">
                    <div className="bg-slate-800/50 border-b border-slate-800 p-3 flex justify-between items-center">
                        <div className="flex gap-1.5">
                            <div className="w-3 h-3 rounded-full bg-red-500/20 border border-red-500/50"></div>
                            <div className="w-3 h-3 rounded-full bg-yellow-500/20 border border-yellow-500/50"></div>
                            <div className="w-3 h-3 rounded-full bg-green-500/20 border border-green-500/50"></div>
                        </div>
                        <span className="text-xs text-slate-500 font-mono">transcript.txt</span>
                    </div>
                    <div className="flex-1 p-8 overflow-y-auto custom-scrollbar">
                        <pre className="whitespace-pre-wrap font-sans text-slate-300 leading-relaxed text-base">
                            {task.result}
                        </pre>
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};