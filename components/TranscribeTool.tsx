/// <reference lib="dom" />
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import { 
  Upload, Link as LinkIcon, Mic, Settings, FileVideo, 
  Play, CheckCircle, Loader2, AlertCircle, Copy, 
  FileText, Trash2, RefreshCw, File, X, Pause, PlayCircle, Eye, List
} from 'lucide-react';
import { transcribeAudio } from '../services/geminiService';

// --- Types ---

interface TranscriptionSettings {
  language: 'auto' | 'ru' | 'en';
  enableTimestamps: boolean;
  enableDiarization: boolean;
  maxSpeakers?: number;
}

type TaskStatus = 'pending' | 'processing' | 'paused' | 'completed' | 'error';

interface TranscriptionTask {
  id: string;
  type: 'file' | 'link';
  name: string;
  source: File | string; // File object or URL string
  status: TaskStatus;
  progress: number; // 0 to 100
  result?: string;
  error?: string;
  createdAt: number;
  settings: TranscriptionSettings;
}

interface UploadedFile {
  file: File;
  preview?: string;
}

const SUPPORTED_PLATFORMS = [
  { name: 'YouTube', icon: '▶️', domain: 'youtube.com' },
  { name: 'RuTube', icon: '📺', domain: 'rutube.ru' },
  { name: 'Дзен', icon: '📰', domain: 'dzen.ru' },
  { name: 'Google Drive', icon: '📁', domain: 'drive.google.com' },
  { name: 'Яндекс Диск', icon: '📂', domain: 'disk.yandex.ru' },
];

const MAX_FILE_SIZE = 2 * 1024 * 1024 * 1024; // 2GB

const TranscribeTool: React.FC = () => {
  // --- State ---
  // Input State
  const [activeTab, setActiveTab] = useState<'upload' | 'link'>('upload');
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkPreview, setLinkPreview] = useState<{title: string; duration: string} | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [isValidatingLink, setIsValidatingLink] = useState(false);
  
  // Settings State
  const [settings, setSettings] = useState<TranscriptionSettings>({
    language: 'auto',
    enableTimestamps: false,
    enableDiarization: false,
  });
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  // Queue State
  const [tasks, setTasks] = useState<TranscriptionTask[]>([]);
  const [isQueueRunning, setIsQueueRunning] = useState(true);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null); // For detailed view
  const [copied, setCopied] = useState(false);

  // Refs
  const linkTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const processingRef = useRef<boolean>(false); // To prevent double processing

  // --- Queue Processor ---
  useEffect(() => {
    const processNextTask = async () => {
      // If queue paused or already processing a task, skip
      if (!isQueueRunning || processingRef.current) return;

      // Find next pending task
      const nextTask = tasks.find(t => t.status === 'pending');
      if (!nextTask) return;

      processingRef.current = true;
      const taskId = nextTask.id;

      // Update status to processing
      updateTaskStatus(taskId, 'processing', 0);

      try {
        let resultText = "";

        // Simulate progress timer (Gemini API doesn't provide real-time progress for non-streaming generation yet)
        const progressInterval = setInterval(() => {
          setTasks(prev => prev.map(t => {
            if (t.id === taskId && t.status === 'processing' && t.progress < 90) {
              return { ...t, progress: t.progress + 5 + Math.random() * 5 };
            }
            return t;
          }));
        }, 800);

        if (nextTask.type === 'file' && nextTask.source instanceof File) {
           // Read File
           const base64Content = await readFileToBase64(nextTask.source);
           // Call API
           resultText = await transcribeAudio(base64Content, nextTask.source.type, nextTask.settings);
        } else if (nextTask.type === 'link') {
           // Mock Link Processing (API limitation in this demo)
           await new Promise(resolve => setTimeout(resolve, 3000)); // Wait a bit
           resultText = `[DEMO] Транскрибация по ссылке (${nextTask.source}) недоступна в этом демо-интерфейсе. Пожалуйста, используйте загрузку файлов для реальной проверки Gemini API.`;
        }

        clearInterval(progressInterval);
        
        // Success
        setTasks(prev => prev.map(t => 
          t.id === taskId ? { ...t, status: 'completed', progress: 100, result: resultText } : t
        ));

      } catch (error) {
        console.error("Task failed", error);
        setTasks(prev => prev.map(t => 
          t.id === taskId ? { ...t, status: 'error', progress: 0, error: "Ошибка обработки API" } : t
        ));
      } finally {
        processingRef.current = false;
      }
    };

    processNextTask();
  }, [tasks, isQueueRunning]);


  // --- Helper Functions ---

  const updateTaskStatus = (id: string, status: TaskStatus, progress?: number) => {
    setTasks(prev => prev.map(t => 
      t.id === id ? { ...t, status, progress: progress !== undefined ? progress : t.progress } : t
    ));
  };

  const readFileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        // Remove data URL prefix
        const base64 = result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
    });
  };

  // --- Drag & Drop ---
  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file) {
      if (file.size > MAX_FILE_SIZE) {
        alert('Файл слишком большой. Максимальный размер: 2 GB');
        return;
      }
      setUploadedFile({ file });
      setActiveTab('upload');
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
        'audio/*': ['.mp3', '.wav', '.m4a', '.ogg', '.flac'],
        'video/*': ['.mp4', '.webm', '.mov']
    },
    maxFiles: 1,
    maxSize: MAX_FILE_SIZE,
  });

  // --- Actions ---

  const validateLink = async (url: string) => {
    if (!url.trim()) {
      setLinkPreview(null);
      setLinkError(null);
      return;
    }

    setIsValidatingLink(true);
    setLinkError(null);
    setLinkPreview(null);

    // Mock validation
    setTimeout(() => {
        try {
            const urlObj = new URL(url);
            const isSupported = SUPPORTED_PLATFORMS.some(p => 
                urlObj.hostname.includes(p.domain)
            ) || /\.(mp3|mp4|m4a|wav|webm|ogg)$/i.test(urlObj.pathname);

            if (!isSupported) {
                setLinkError('Платформа не поддерживается. Используйте YouTube, RuTube или прямую ссылку.');
            } else {
                setLinkPreview({
                    title: "Видео по ссылке",
                    duration: "--:--"
                });
            }
        } catch (e) {
            setLinkError('Некорректный URL');
        } finally {
            setIsValidatingLink(false);
        }
    }, 800);
  };

  const handleLinkChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const url = e.target.value;
    setLinkUrl(url);
    if (linkTimeoutRef.current) clearTimeout(linkTimeoutRef.current);
    linkTimeoutRef.current = setTimeout(() => validateLink(url), 500);
  };

  const handleAddToQueue = () => {
    if (!agreedToTerms) {
      alert('Пожалуйста, подтвердите права на контент');
      return;
    }

    const newTask: TranscriptionTask = {
      id: Date.now().toString(),
      type: activeTab === 'upload' ? 'file' : 'link',
      name: activeTab === 'upload' ? uploadedFile!.file.name : (linkPreview?.title || linkUrl),
      source: activeTab === 'upload' ? uploadedFile!.file : linkUrl,
      status: 'pending',
      progress: 0,
      createdAt: Date.now(),
      settings: { ...settings }
    };

    setTasks(prev => [...prev, newTask]);
    
    // Reset Input
    setUploadedFile(null);
    setLinkUrl('');
    setLinkPreview(null);
    setAgreedToTerms(false);
  };

  const handleDeleteTask = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setTasks(prev => prev.filter(t => t.id !== id));
    if (activeTaskId === id) setActiveTaskId(null);
  };

  const handlePauseTask = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setTasks(prev => prev.map(t => 
      t.id === id && t.status === 'pending' ? { ...t, status: 'paused' } : t
    ));
  };

  const handleResumeTask = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setTasks(prev => prev.map(t => 
      t.id === id && t.status === 'paused' ? { ...t, status: 'pending' } : t
    ));
  };

  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxt = (text: string, filename: string) => {
    const element = document.createElement("a");
    const file = new Blob([text], {type: 'text/plain'});
    element.href = URL.createObjectURL(file);
    element.download = `${filename}_transcript.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  };

  const canAdd = agreedToTerms && (
    (activeTab === 'upload' && uploadedFile) ||
    (activeTab === 'link' && linkUrl && linkPreview && !linkError)
  );

  // --- Render Detail View ---
  if (activeTaskId) {
    const activeTask = tasks.find(t => t.id === activeTaskId);
    if (!activeTask) {
        setActiveTaskId(null);
        return null;
    }

    return (
        <div className="flex flex-col h-full bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden p-6 animate-fade-in">
            <div className="mb-6 flex justify-between items-start">
                <div>
                    <h2 className="text-xl font-bold text-white mb-1 line-clamp-1">{activeTask.name}</h2>
                    <div className="flex items-center gap-2 text-slate-400 text-sm">
                        <span>{new Date(activeTask.createdAt).toLocaleTimeString()}</span>
                        <span>•</span>
                        <span className="uppercase">{activeTask.settings.language === 'auto' ? 'Авто' : activeTask.settings.language}</span>
                    </div>
                </div>
                <button onClick={() => setActiveTaskId(null)} className="text-slate-400 hover:text-white flex items-center gap-1 text-sm bg-slate-800 p-2 rounded-lg transition-colors">
                    <X className="w-4 h-4" /> Закрыть
                </button>
            </div>
            
            {activeTask.status === 'completed' && activeTask.result ? (
                <>
                    <div className="flex gap-3 mb-4">
                        <button onClick={() => handleDownloadTxt(activeTask.result!, activeTask.name)} className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm text-white transition-colors border border-slate-700">
                            <FileText className="w-4 h-4" /> Скачать TXT
                        </button>
                        <button onClick={() => handleCopyText(activeTask.result!)} className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm text-white transition-colors border border-slate-700">
                            <Copy className="w-4 h-4" /> {copied ? 'Скопировано!' : 'Копировать'}
                        </button>
                    </div>
                    <div className="flex-1 bg-slate-950 rounded-xl p-6 overflow-y-auto border border-slate-800">
                        <pre className="whitespace-pre-wrap font-sans text-slate-300 leading-relaxed text-sm">
                            {activeTask.result}
                        </pre>
                    </div>
                </>
            ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
                    <Loader2 className="w-10 h-10 animate-spin mb-4 text-blue-500" />
                    <p>Задача еще обрабатывается...</p>
                </div>
            )}
        </div>
    );
  }

  // --- Render Main View ---
  return (
    <div className="flex flex-col h-full gap-6">
       
       {/* Top Section: Input */}
       <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl p-6 flex-shrink-0">
            <div className="flex flex-col lg:flex-row gap-6">
                
                {/* Left: Source Selection */}
                <div className="flex-1">
                    <div className="flex mb-4 bg-slate-800 p-1 rounded-xl w-fit">
                        <button
                            onClick={() => setActiveTab('upload')}
                            className={`flex items-center gap-2 py-2 px-4 rounded-lg transition-all text-sm font-medium ${
                            activeTab === 'upload' 
                                ? 'bg-blue-600 text-white shadow-lg' 
                                : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            <Upload className="w-4 h-4" /> Загрузить
                        </button>
                        <button
                            onClick={() => setActiveTab('link')}
                            className={`flex items-center gap-2 py-2 px-4 rounded-lg transition-all text-sm font-medium ${
                            activeTab === 'link' 
                                ? 'bg-blue-600 text-white shadow-lg' 
                                : 'text-slate-400 hover:text-white'
                            }`}
                        >
                            <LinkIcon className="w-4 h-4" /> Ссылка
                        </button>
                    </div>

                    {activeTab === 'upload' ? (
                        <div
                            {...getRootProps()}
                            className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all duration-300 h-40 flex flex-col items-center justify-center ${
                                isDragActive 
                                ? 'border-blue-500 bg-blue-500/10' 
                                : 'border-slate-700 hover:border-slate-500 bg-slate-800/30'
                            }`}
                        >
                            <input {...getInputProps()} />
                            {uploadedFile ? (
                                <div className="flex flex-col items-center animate-fade-in">
                                    <FileVideo className="w-8 h-8 text-green-400 mb-2" />
                                    <p className="font-medium text-white line-clamp-1">{uploadedFile.file.name}</p>
                                    <p className="text-xs text-slate-400">{formatFileSize(uploadedFile.file.size)}</p>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); setUploadedFile(null); }}
                                        className="mt-2 text-red-400 hover:text-red-300 text-xs"
                                    >
                                        Удалить
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <Upload className="w-8 h-8 text-slate-500 mb-2" />
                                    <p className="text-sm text-slate-300">Перетащите файл или нажмите</p>
                                    <p className="text-xs text-slate-500 mt-1">MP3, MP4, WAV (до 2GB)</p>
                                </>
                            )}
                        </div>
                    ) : (
                        <div className="h-40 flex flex-col justify-center">
                            <div className="relative">
                                <LinkIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input
                                    type="url"
                                    value={linkUrl}
                                    onChange={handleLinkChange}
                                    placeholder="https://youtube.com/..."
                                    className="w-full pl-10 pr-4 py-3 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-blue-500"
                                />
                            </div>
                            {linkPreview && (
                                <div className="mt-2 text-xs text-green-400 flex items-center gap-1">
                                    <CheckCircle className="w-3 h-3" /> {linkPreview.title}
                                </div>
                            )}
                             {linkError && (
                                <div className="mt-2 text-xs text-red-400 flex items-center gap-1">
                                    <AlertCircle className="w-3 h-3" /> {linkError}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Right: Settings & Action */}
                <div className="flex-1 flex flex-col justify-between">
                     <div className="space-y-3">
                         <h3 className="text-sm font-medium text-slate-300 flex items-center gap-2"><Settings className="w-4 h-4"/> Настройки</h3>
                         
                         <div className="flex gap-4">
                            <select
                                value={settings.language}
                                onChange={(e) => setSettings({...settings, language: (e.target as HTMLSelectElement).value as any})}
                                className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                            >
                                <option value="auto">🌐 Язык: Авто</option>
                                <option value="ru">🇷🇺 Русский</option>
                                <option value="en">🇬🇧 Английский</option>
                            </select>

                            <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-400 hover:text-white">
                                <input
                                    type="checkbox"
                                    checked={settings.enableTimestamps}
                                    onChange={(e) => setSettings({...settings, enableTimestamps: (e.target as HTMLInputElement).checked})}
                                    className="rounded border-slate-600 bg-slate-800 text-blue-500"
                                />
                                Таймкоды
                            </label>
                            
                            <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-400 hover:text-white">
                                <input
                                    type="checkbox"
                                    checked={settings.enableDiarization}
                                    onChange={(e) => setSettings({...settings, enableDiarization: (e.target as HTMLInputElement).checked})}
                                    className="rounded border-slate-600 bg-slate-800 text-blue-500"
                                />
                                Спикеры
                            </label>
                         </div>
                     </div>

                     <div className="mt-4 pt-4 border-t border-slate-800">
                        <label className="flex items-start gap-2 cursor-pointer mb-4">
                            <input
                                type="checkbox"
                                checked={agreedToTerms}
                                onChange={(e) => setAgreedToTerms((e.target as HTMLInputElement).checked)}
                                className="mt-0.5 rounded border-slate-600 bg-slate-800 text-blue-500"
                            />
                            <span className="text-xs text-slate-500">Подтверждаю права на контент для обработки API.</span>
                        </label>
                        <button
                            onClick={handleAddToQueue}
                            disabled={!canAdd}
                            className={`w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all ${
                                canAdd
                                ? 'bg-blue-600 text-white hover:bg-blue-500'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                        >
                            <List className="w-4 h-4" /> Добавить в очередь
                        </button>
                     </div>
                </div>
            </div>
       </div>

       {/* Bottom Section: Queue List */}
       <div className="flex-1 bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden flex flex-col">
            <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/50 backdrop-blur-sm">
                <h3 className="font-semibold text-white flex items-center gap-2">
                    <List className="w-4 h-4 text-blue-400"/> Очередь задач ({tasks.length})
                </h3>
                <button 
                    onClick={() => setIsQueueRunning(!isQueueRunning)}
                    className={`text-xs px-3 py-1.5 rounded-lg border transition-colors flex items-center gap-1.5 ${
                        isQueueRunning 
                        ? 'border-green-500/30 text-green-400 bg-green-500/10 hover:bg-green-500/20' 
                        : 'border-yellow-500/30 text-yellow-400 bg-yellow-500/10 hover:bg-yellow-500/20'
                    }`}
                >
                    {isQueueRunning ? <Pause className="w-3 h-3"/> : <PlayCircle className="w-3 h-3"/>}
                    {isQueueRunning ? 'Очередь активна' : 'Очередь на паузе'}
                </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {tasks.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-500 opacity-50">
                        <List className="w-12 h-12 mb-2"/>
                        <p>Очередь пуста</p>
                    </div>
                ) : (
                    tasks.map(task => (
                        <div key={task.id} className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-4 flex items-center gap-4 hover:border-slate-600 transition-colors">
                            {/* Icon */}
                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                                task.status === 'completed' ? 'bg-green-500/20 text-green-400' :
                                task.status === 'error' ? 'bg-red-500/20 text-red-400' :
                                task.status === 'processing' ? 'bg-blue-500/20 text-blue-400' :
                                'bg-slate-700 text-slate-400'
                            }`}>
                                {task.status === 'processing' ? <Loader2 className="w-5 h-5 animate-spin"/> :
                                 task.status === 'completed' ? <CheckCircle className="w-5 h-5"/> :
                                 task.status === 'error' ? <AlertCircle className="w-5 h-5"/> :
                                 <FileVideo className="w-5 h-5"/>}
                            </div>

                            {/* Info */}
                            <div className="flex-1 min-w-0">
                                <div className="flex justify-between mb-1">
                                    <h4 className="font-medium text-white truncate text-sm">{task.name}</h4>
                                    <span className={`text-xs font-medium capitalize ${
                                        task.status === 'completed' ? 'text-green-400' :
                                        task.status === 'processing' ? 'text-blue-400' :
                                        task.status === 'error' ? 'text-red-400' :
                                        task.status === 'paused' ? 'text-yellow-400' :
                                        'text-slate-500'
                                    }`}>
                                        {task.status === 'pending' ? 'Ожидание' : 
                                         task.status === 'processing' ? 'Обработка' : 
                                         task.status === 'paused' ? 'Пауза' :
                                         task.status === 'completed' ? 'Готово' : 'Ошибка'}
                                    </span>
                                </div>
                                
                                {/* Progress Bar */}
                                <div className="w-full bg-slate-700 rounded-full h-1.5 overflow-hidden">
                                    <div 
                                        className={`h-full rounded-full transition-all duration-500 ${
                                            task.status === 'completed' ? 'bg-green-500' :
                                            task.status === 'error' ? 'bg-red-500' :
                                            task.status === 'paused' ? 'bg-yellow-500' :
                                            'bg-blue-500'
                                        }`}
                                        style={{ width: `${task.progress}%` }}
                                    ></div>
                                </div>
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-2">
                                {task.status === 'completed' && (
                                    <button 
                                        onClick={() => setActiveTaskId(task.id)}
                                        className="p-2 hover:bg-blue-500/20 text-blue-400 rounded-lg transition-colors"
                                        title="Посмотреть результат"
                                    >
                                        <Eye className="w-4 h-4" />
                                    </button>
                                )}
                                
                                {task.status === 'pending' && (
                                    <button 
                                        onClick={(e) => handlePauseTask(task.id, e)}
                                        className="p-2 hover:bg-yellow-500/20 text-yellow-400 rounded-lg transition-colors"
                                        title="Приостановить"
                                    >
                                        <Pause className="w-4 h-4" />
                                    </button>
                                )}

                                {task.status === 'paused' && (
                                    <button 
                                        onClick={(e) => handleResumeTask(task.id, e)}
                                        className="p-2 hover:bg-green-500/20 text-green-400 rounded-lg transition-colors"
                                        title="Возобновить"
                                    >
                                        <Play className="w-4 h-4" />
                                    </button>
                                )}

                                <button 
                                    onClick={(e) => handleDeleteTask(task.id, e)}
                                    className="p-2 hover:bg-red-500/20 text-slate-500 hover:text-red-400 rounded-lg transition-colors"
                                    title="Удалить"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>
       </div>
    </div>
  );
};

export default TranscribeTool;