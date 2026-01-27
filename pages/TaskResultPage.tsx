import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Download, FileText, ArrowLeft, RefreshCw, 
  CheckCircle, Loader2, AlertCircle, Copy, File, Clock
} from 'lucide-react';
import { getTaskById, updateTask, TranscriptionTask, MOCK_RESULT_TEXT } from '../services/taskService';

export const TaskResultPage: React.FC = () => {
  const { taskId } = useParams<{ taskId: string }>();
  const navigate = useNavigate();
  const [task, setTask] = useState<TranscriptionTask | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!taskId) return;
    const t = getTaskById(taskId);
    if (t) {
        setTask(t);
        // If pending/processing, start simulation
        if (t.status === 'pending' || t.status === 'processing') {
            startSimulation(t.id);
        }
    } else {
        navigate('/tasks');
    }
  }, [taskId, navigate]);

  const startSimulation = (id: string) => {
    // If it's pending, we might want to show pending for a moment, but for this demo we switch to processing
    updateTask(id, { status: 'processing', progress: 0 });
    setTask(prev => prev ? { ...prev, status: 'processing', progress: 0 } : null);

    let progress = 0;
    const interval = setInterval(() => {
        progress += 2; // Slower progress for realism
        
        // Update local state for smooth animation
        setTask(prev => prev ? { ...prev, progress: Math.min(progress, 99) } : null);
        
        if (progress >= 100) {
            clearInterval(interval);
            const completedUpdate = {
                status: 'completed' as const,
                progress: 100,
                result: MOCK_RESULT_TEXT
            };
            updateTask(id, completedUpdate);
            setTask(prev => prev ? { ...prev, ...completedUpdate } : null);
        }
    }, 150);
  };

  const handleCopyText = () => {
    if (task?.result) {
      navigator.clipboard.writeText(task.result);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = (format: 'txt' | 'docx' | 'pdf') => {
    if (format === 'txt' && task?.result) {
        const element = document.createElement("a");
        const file = new Blob([task.result], {type: 'text/plain'});
        element.href = URL.createObjectURL(file);
        element.download = `transcript_${task.id}.txt`;
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);
    } else {
        alert("В демо-версии доступен экспорт только в TXT формат.");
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
                    <h1 className="text-xl font-bold text-white mb-1">{task.title}</h1>
                    <div className="flex items-center gap-2 text-sm text-slate-400">
                        <span>ID: {task.id}</span>
                        <span>•</span>
                        <span className="uppercase">{task.type}</span>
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
                        <span className="font-medium">Ожидание</span>
                    </div>
                ) : (
                    <div className="bg-blue-500/10 text-blue-400 px-3 py-1.5 rounded-lg flex items-center gap-2 border border-blue-500/20 shadow-sm">
                        <Loader2 className="w-4 h-4 animate-spin" /> 
                        <span className="font-medium">Обработка</span>
                    </div>
                )}
            </div>

            {/* Progress Bar Area */}
            {(task.status === 'processing' || task.status === 'pending') && (
                <div className="bg-slate-900/50 rounded-xl p-4 border border-slate-700/50">
                    <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium text-blue-400 flex items-center gap-2">
                            {task.status === 'pending' ? 'Подготовка к запуску...' : 'Идет транскрибация аудио...'}
                        </span>
                        <span className="text-sm font-bold text-white">{Math.round(task.progress)}%</span>
                    </div>
                    <div className="w-full bg-slate-700 rounded-full h-2.5 overflow-hidden">
                        <div 
                            className={`h-full rounded-full transition-all duration-300 ease-out ${
                                task.status === 'pending' ? 'bg-yellow-500' : 'bg-blue-500'
                            }`}
                            style={{ width: `${Math.max(task.progress, 5)}%` }}
                        />
                    </div>
                    <p className="text-xs text-slate-500 mt-2">
                        {task.status === 'pending' 
                            ? 'Задача находится в очереди...' 
                            : 'AI анализирует речь и формирует текст. Это может занять несколько минут.'}
                    </p>
                </div>
            )}
            
            {/* Completion Stats (Optional) */}
            {task.status === 'completed' && (
                <div className="grid grid-cols-3 gap-4 mt-2">
                   <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-700/50 text-center">
                       <p className="text-xs text-slate-500 mb-1">Длительность</p>
                       <p className="text-sm font-medium text-white">02:14</p>
                   </div>
                   <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-700/50 text-center">
                       <p className="text-xs text-slate-500 mb-1">Слов</p>
                       <p className="text-sm font-medium text-white">{task.result ? task.result.split(' ').length : 0}</p>
                   </div>
                   <div className="bg-slate-900/50 p-3 rounded-lg border border-slate-700/50 text-center">
                       <p className="text-xs text-slate-500 mb-1">Точность</p>
                       <p className="text-sm font-medium text-green-400">98%</p>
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
                        <span className="text-xs text-slate-500 font-mono">result.txt</span>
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

// Internal style helper
const style = document.createElement('style');
style.innerHTML = `
  .btn-secondary {
    @apply flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 rounded-xl text-sm font-medium text-slate-300 transition-all border border-slate-700 shadow-sm hover:shadow active:scale-95;
  }
  .animate-fade-in-up {
    animation: fadeInUp 0.5s ease-out;
  }
  @keyframes fadeInUp {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }
`;
document.head.appendChild(style);