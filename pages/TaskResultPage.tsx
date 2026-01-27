import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Download, FileText, ArrowLeft, RefreshCw, 
  CheckCircle, Loader2, AlertCircle, Copy, File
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
    updateTask(id, { status: 'processing', progress: 0 });
    setTask(prev => prev ? { ...prev, status: 'processing', progress: 0 } : null);

    let progress = 0;
    const interval = setInterval(() => {
        progress += 5; // +5% every 200ms = 4 seconds total
        
        // Update local state for smooth animation
        setTask(prev => prev ? { ...prev, progress: Math.min(progress, 99) } : null);
        
        // Persist occasionally if needed, but here we just wait for end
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
    }, 250);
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
        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 mb-6">
            <div className="flex justify-between items-start mb-4">
                <div>
                    <h1 className="text-xl font-bold text-white mb-1">{task.title}</h1>
                    <div className="flex items-center gap-2 text-sm text-slate-400">
                        <span>ID: {task.id}</span>
                        <span>•</span>
                        <span className="uppercase">{task.type}</span>
                    </div>
                </div>
                {task.status === 'completed' ? (
                    <div className="bg-green-500/10 text-green-400 px-3 py-1 rounded-lg flex items-center gap-2 border border-green-500/20">
                        <CheckCircle className="w-4 h-4" /> Готово
                    </div>
                ) : task.status === 'failed' ? (
                    <div className="bg-red-500/10 text-red-400 px-3 py-1 rounded-lg flex items-center gap-2 border border-red-500/20">
                        <AlertCircle className="w-4 h-4" /> Ошибка
                    </div>
                ) : (
                    <div className="bg-blue-500/10 text-blue-400 px-3 py-1 rounded-lg flex items-center gap-2 border border-blue-500/20">
                        <Loader2 className="w-4 h-4 animate-spin" /> Обработка
                    </div>
                )}
            </div>

            {/* Progress Bar */}
            {(task.status === 'processing' || task.status === 'pending') && (
                <div className="space-y-2">
                    <div className="flex justify-between text-xs text-slate-400">
                        <span>Процесс транскрибации...</span>
                        <span>{Math.round(task.progress)}%</span>
                    </div>
                    <div className="w-full bg-slate-700 rounded-full h-2 overflow-hidden">
                        <div 
                            className="bg-blue-500 h-full rounded-full transition-all duration-300 ease-out"
                            style={{ width: `${task.progress}%` }}
                        />
                    </div>
                </div>
            )}
        </div>

        {/* Result Area */}
        {task.status === 'completed' && task.result && (
            <div className="flex-1 flex flex-col min-h-0">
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
                    <button onClick={handleCopyText} className="btn-secondary ml-auto">
                        <Copy className="w-4 h-4" /> {copied ? 'Скопировано!' : 'Копировать'}
                    </button>
                </div>

                {/* Text Editor Lookalike */}
                <div className="flex-1 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col shadow-lg">
                    <div className="bg-slate-800/50 border-b border-slate-800 p-3 flex gap-2">
                        <div className="flex gap-1.5">
                            <div className="w-3 h-3 rounded-full bg-red-500/20 border border-red-500/50"></div>
                            <div className="w-3 h-3 rounded-full bg-yellow-500/20 border border-yellow-500/50"></div>
                            <div className="w-3 h-3 rounded-full bg-green-500/20 border border-green-500/50"></div>
                        </div>
                    </div>
                    <div className="flex-1 p-8 overflow-y-auto">
                        <pre className="whitespace-pre-wrap font-sans text-slate-300 leading-relaxed text-sm lg:text-base">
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
    @apply flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm text-white transition-colors border border-slate-700;
  }
`;
document.head.appendChild(style);
