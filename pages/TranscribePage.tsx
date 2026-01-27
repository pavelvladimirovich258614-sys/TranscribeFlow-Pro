/// <reference lib="dom" />
import React, { useState, useCallback, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import { useNavigate } from 'react-router-dom';
import { 
  Upload, Link as LinkIcon, Mic, Settings, FileVideo, 
  CheckCircle, Loader2, AlertCircle, FileAudio
} from 'lucide-react';
import { createTask, TranscriptionTask } from '../services/taskService';
import { 
  transcribeFile, 
  transcribeFromUrl, 
  detectPlatform, 
  PlatformInfo 
} from '../services/transcriptionService';
import { CONFIG } from '../config';

interface TranscriptionSettings {
  language: 'auto' | 'ru' | 'en';
  enableTimestamps: boolean;
  enableDiarization: boolean;
}

export const TranscribePage: React.FC = () => {
  const navigate = useNavigate();
  
  // State
  const [activeTab, setActiveTab] = useState<'upload' | 'link'>('upload');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [linkUrl, setLinkUrl] = useState('');
  const [platformInfo, setPlatformInfo] = useState<PlatformInfo | null>(null);
  
  const [settings, setSettings] = useState<TranscriptionSettings>({
    language: 'auto',
    enableTimestamps: false,
    enableDiarization: false,
  });
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  
  // Processing State
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Reset state on tab change
  useEffect(() => {
    setError(null);
    setProgress(0);
    setStatusText('');
  }, [activeTab]);

  // Platform Detection
  useEffect(() => {
    if (linkUrl.trim()) {
      setPlatformInfo(detectPlatform(linkUrl));
    } else {
      setPlatformInfo(null);
    }
  }, [linkUrl]);

  // Drag & Drop
  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file) {
      if (file.size > CONFIG.MAX_FILE_SIZE_MB * 1024 * 1024) {
        alert(`Файл слишком большой. Максимум: ${CONFIG.MAX_FILE_SIZE_MB} MB`);
        return;
      }
      setUploadedFile(file);
      setActiveTab('upload');
      setError(null);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'audio/*': CONFIG.SUPPORTED_AUDIO,
      'video/*': CONFIG.SUPPORTED_VIDEO
    },
    maxFiles: 1,
    maxSize: CONFIG.MAX_FILE_SIZE_MB * 1024 * 1024,
  });

  const handleSubmit = async () => {
    if (!agreedToTerms) {
      alert('Пожалуйста, подтвердите права на контент');
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    setError(null);
    setStatusText("Подключение к серверу...");

    try {
      // Preliminary task creation (optimistic UI)
      // Note: Real ID comes from backend, but we use a temp one or handle the flow differently.
      // In this flow, we wait for backend to give us an ID inside the service call, 
      // but to show "My Tasks" correctly, we need to know the ID.
      // We will rely on the service to return the ID once started.

      const taskSettings = {
          language: settings.language,
          includeTimestamps: settings.enableTimestamps,
          includeSpeakers: settings.enableDiarization
      };

      let taskId: string;

      if (activeTab === 'upload' && uploadedFile) {
        // This function now returns the Task ID after submission and polling starts
        taskId = await transcribeFile(uploadedFile, taskSettings, (p, s) => {
          setProgress(p);
          setStatusText(s);
        });
      } else if (activeTab === 'link' && linkUrl) {
        taskId = await transcribeFromUrl(linkUrl, taskSettings, (p, s) => {
          setProgress(p);
          setStatusText(s);
        });
      } else {
        throw new Error('Не выбран источник');
      }

      // Once we have a task ID (meaning it's created on backend), we can redirect
      // The service layer has already updated the local task store via `updateTask`
      // We just need to make sure the initial task record exists in local store
      
      // We'll create a local record now if it wasn't fully synced yet, ensuring we have metadata
      const taskTitle = activeTab === 'upload' ? uploadedFile!.name : platformInfo?.name || linkUrl;
      const taskSource = activeTab === 'upload' ? uploadedFile!.name : linkUrl;
      
      createTask({
        id: taskId,
        type: activeTab === 'upload' ? 'file' : 'link',
        title: taskTitle,
        source: taskSource,
        status: 'completed', // If we are here, polling finished
        progress: 100,
        result: '', // Will be loaded from storage/backend on result page
        createdAt: new Date().toISOString(),
        settings: {
          language: settings.language,
          timestamps: settings.enableTimestamps,
          diarization: settings.enableDiarization
        }
      });

      navigate(`/tasks/${taskId}`);

    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Ошибка подключения к серверу обработки.');
      setProgress(0);
    } finally {
      setIsProcessing(false);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  };

  const canSubmit = agreedToTerms && (
    (activeTab === 'upload' && uploadedFile) ||
    (activeTab === 'link' && linkUrl && platformInfo && platformInfo.platform !== 'unknown')
  );

  return (
    <div className="min-h-full">
      <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
        
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2 text-white">
            <Mic className="w-6 h-6 text-blue-500" />
            Боевой Режим: TranscribeFlow
          </h1>
          <p className="text-slate-400 mt-1">
            Серверная обработка файлов до 2GB и любых ссылок (YouTube, VK, RuTube).
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex bg-slate-800 rounded-xl p-1">
          <button
            onClick={() => setActiveTab('upload')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-lg transition-colors font-medium ${
              activeTab === 'upload' 
                ? 'bg-blue-600 text-white shadow-lg' 
                : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <Upload className="w-5 h-5" />
            Загрузить файл
          </button>
          <button
            onClick={() => setActiveTab('link')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-lg transition-colors font-medium ${
              activeTab === 'link' 
                ? 'bg-blue-600 text-white shadow-lg' 
                : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <LinkIcon className="w-5 h-5" />
            Вставить ссылку
          </button>
        </div>

        {/* Upload Tab */}
        {activeTab === 'upload' && (
          <div className="animate-fade-in">
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-colors relative overflow-hidden ${
                isDragActive 
                  ? 'border-blue-500 bg-blue-500/10' 
                  : 'border-slate-700 hover:border-slate-500 bg-slate-800/30'
              }`}
            >
              <input {...getInputProps()} />
              
              {uploadedFile ? (
                <div className="flex flex-col items-center relative z-10">
                  <div className="w-16 h-16 bg-blue-500/20 rounded-2xl flex items-center justify-center mb-4 text-blue-400 border border-blue-500/30">
                    {uploadedFile.type.startsWith('video') ? <FileVideo className="w-8 h-8" /> : <FileAudio className="w-8 h-8"/>}
                  </div>
                  <p className="text-lg font-medium text-white">{uploadedFile.name}</p>
                  <p className="text-slate-400 mt-1 font-mono text-sm">{formatFileSize(uploadedFile.size)}</p>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setUploadedFile(null);
                    }}
                    className="mt-4 px-3 py-1 bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded-full text-sm transition-colors border border-red-500/20"
                  >
                    Удалить
                  </button>
                </div>
              ) : (
                <>
                  <Upload className="w-16 h-16 text-slate-500 mx-auto mb-4" />
                  <p className="text-lg mb-2 text-white">
                    {isDragActive ? 'Отпустите файл здесь' : 'Перетащите файл сюда'}
                  </p>
                  <p className="text-slate-400 mb-4">или нажмите для выбора</p>
                  <div className="flex gap-2 justify-center flex-wrap opacity-60">
                      {['MP3', 'MP4', 'WAV', 'MKV', 'MOV'].map(ext => (
                          <span key={ext} className="px-2 py-1 bg-slate-800 rounded text-xs text-slate-400 border border-slate-700">{ext}</span>
                      ))}
                  </div>
                  <p className="text-xs text-slate-600 mt-4">До {CONFIG.MAX_FILE_SIZE_MB} MB</p>
                </>
              )}
            </div>
          </div>
        )}

        {/* Link Tab */}
        {activeTab === 'link' && (
          <div className="animate-fade-in space-y-4">
            <div className="relative">
              <LinkIcon className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://youtube.com/watch?v=... или https://vk.com/video..."
                className="w-full pl-12 pr-4 py-4 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </div>

            {platformInfo && (
                <div className={`p-4 rounded-xl flex items-center gap-4 border transition-colors ${
                    platformInfo.platform !== 'unknown' 
                    ? 'bg-blue-900/20 border-blue-500/30' 
                    : 'bg-red-900/10 border-red-500/20'
                }`}>
                    <div className="text-3xl">{platformInfo.icon}</div>
                    <div>
                        <div className="font-bold text-white flex items-center gap-2">
                            {platformInfo.name}
                            {platformInfo.platform !== 'unknown' && <CheckCircle className="w-4 h-4 text-blue-400" />}
                        </div>
                        <div className="text-sm mt-0.5">
                            {platformInfo.platform !== 'unknown' ? (
                                <span className="text-slate-300">Платформа определена. Сервер загрузит и обработает контент.</span>
                            ) : (
                                <span className="text-red-300">Неподдерживаемая ссылка или формат.</span>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <div className="flex flex-wrap gap-2 text-xs text-slate-500 pt-2">
                <span>Поддерживаются:</span>
                <span className="text-slate-300">🎬 YouTube</span>
                <span className="text-slate-300">📺 RuTube</span>
                <span className="text-slate-300">🎯 Дзен</span>
                <span className="text-slate-300">📱 VK</span>
                <span className="text-slate-300">📁 Google/Yandex</span>
            </div>
          </div>
        )}

        {/* Settings Block */}
        <div className="bg-slate-800/30 rounded-2xl p-6 border border-slate-800">
          <div className="flex items-center gap-2 mb-4 text-slate-300 font-medium">
            <Settings className="w-5 h-5" />
            Настройки транскрибации
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm text-slate-400 mb-2">Основной язык</label>
              <select
                value={settings.language}
                onChange={(e) => setSettings({...settings, language: (e.target as HTMLSelectElement).value as any})}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-blue-500"
              >
                <option value="auto">🌐 Автоопределение (RU/EN)</option>
                <option value="ru">🇷🇺 Русский</option>
                <option value="en">🇬🇧 Английский</option>
              </select>
            </div>

            <div className="space-y-4 pt-1">
              <label className="flex items-center gap-3 cursor-pointer group">
                <input
                    type="checkbox"
                    checked={settings.enableTimestamps}
                    onChange={(e) => setSettings({...settings, enableTimestamps: (e.target as HTMLInputElement).checked})}
                    className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-blue-500 focus:ring-blue-500"
                />
                <span className="text-slate-300 text-sm group-hover:text-white transition-colors">Включить таймкоды</span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer group">
                <input
                    type="checkbox"
                    checked={settings.enableDiarization}
                    onChange={(e) => setSettings({...settings, enableDiarization: (e.target as HTMLInputElement).checked})}
                    className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-blue-500 focus:ring-blue-500"
                />
                <span className="text-slate-300 text-sm group-hover:text-white transition-colors">Разделение спикеров (Diarization)</span>
              </label>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-start gap-3 text-red-300">
                <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                <div className="text-sm whitespace-pre-wrap">{error}</div>
            </div>
        )}

        {/* Action Button & Progress */}
        <div className="space-y-4">
          {!isProcessing && (
              <label className="flex items-start gap-3 cursor-pointer pl-1">
                <input
                  type="checkbox"
                  checked={agreedToTerms}
                  onChange={(e) => setAgreedToTerms((e.target as HTMLInputElement).checked)}
                  className="mt-1 w-4 h-4 rounded border-slate-600 bg-slate-800 text-blue-500"
                />
                <span className="text-slate-400 text-sm select-none">
                  Я подтверждаю права на обработку этого контента.
                </span>
              </label>
          )}

          {isProcessing ? (
             <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-xl relative overflow-hidden">
                <div className="flex justify-between mb-2 z-10 relative">
                    <span className="text-blue-400 font-medium flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {statusText}
                    </span>
                    <span className="text-white font-bold">{Math.round(progress)}%</span>
                </div>
                <div className="w-full bg-slate-700 rounded-full h-2.5 overflow-hidden z-10 relative">
                    <div
                    className="bg-blue-500 h-full rounded-full transition-all duration-300 ease-out"
                    style={{ width: `${progress}%` }}
                    />
                </div>
                {/* Background pulse effect */}
                <div className="absolute inset-0 bg-blue-500/5 animate-pulse z-0"></div>
             </div>
          ) : (
             <button
                onClick={handleSubmit}
                disabled={!canSubmit}
                className={`w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition-all ${
                canSubmit
                    ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/25'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
            >
                <Mic className="w-5 h-5" />
                Начать транскрибацию
            </button>
          )}
        </div>
      </div>
    </div>
  );
};