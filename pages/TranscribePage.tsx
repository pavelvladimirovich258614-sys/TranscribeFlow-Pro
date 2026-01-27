import React, { useState, useCallback, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { useNavigate } from 'react-router-dom';
import { 
  Upload, Link as LinkIcon, Mic, Settings, FileVideo, 
  CheckCircle, Loader2, AlertCircle, Play 
} from 'lucide-react';
import { createTask, TranscriptionTask } from '../services/taskService';

// --- Google Speech API Config ---
const GOOGLE_SPEECH_API_KEY = 'AIzaSyCLVBS70qZVMxTYrp00ofbUbOe7YiQR4x4';

// --- Types ---
interface TranscriptionSettings {
  language: 'auto' | 'ru' | 'en';
  enableTimestamps: boolean;
  enableDiarization: boolean;
}

interface UploadedFile {
  file: File;
}

const SUPPORTED_PLATFORMS = [
  { name: 'YouTube', icon: '▶️', domain: 'youtube.com' },
  { name: 'RuTube', icon: '📺', domain: 'rutube.ru' },
  { name: 'Дзен', icon: '📰', domain: 'dzen.ru' },
  { name: 'Google Drive', icon: '📁', domain: 'drive.google.com' },
  { name: 'Яндекс Диск', icon: '📂', domain: 'disk.yandex.ru' },
  { name: 'VK Video', icon: '🎬', domain: 'vk.com' },
];

const MAX_FILE_SIZE = 2 * 1024 * 1024 * 1024; // 2GB

// --- Helper Functions for Audio Processing ---

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function sliceAudioBuffer(buffer: AudioBuffer, begin: number, end: number, context: AudioContext): AudioBuffer {
  const rate = buffer.sampleRate;
  const startOffset = Math.floor(rate * begin);
  const endOffset = Math.floor(rate * end);
  const frameCount = endOffset - startOffset;
  
  // Create mono buffer for Speech API (cheaper, standard)
  const newBuffer = context.createBuffer(1, frameCount, rate);
  const channelData = buffer.getChannelData(0); // Use first channel
  const newChannelData = newBuffer.getChannelData(0);
  
  for (let i = 0; i < frameCount; i++) {
      newChannelData[i] = channelData[startOffset + i];
  }
  
  return newBuffer;
}

function bufferToWav(abuffer: AudioBuffer) {
  const numOfChan = abuffer.numberOfChannels;
  const length = abuffer.length * numOfChan * 2 + 44;
  const buffer = new ArrayBuffer(length);
  const view = new DataView(buffer);
  const channels = [];
  let i;
  let sample;
  let offset = 0;
  let pos = 0;

  // write WAVE header
  setUint32(0x46464952);                         // "RIFF"
  setUint32(length - 8);                         // file length - 8
  setUint32(0x45564157);                         // "WAVE"

  setUint32(0x20746d66);                         // "fmt " chunk
  setUint32(16);                                 // length = 16
  setUint16(1);                                  // PCM (uncompressed)
  setUint16(numOfChan);
  setUint32(abuffer.sampleRate);
  setUint32(abuffer.sampleRate * 2 * numOfChan); // avg. bytes/sec
  setUint16(numOfChan * 2);                      // block-align
  setUint16(16);                                 // 16-bit (hardcoded in this example)

  setUint32(0x61746164);                         // "data" - chunk
  setUint32(length - pos - 4);                   // chunk length

  for(i = 0; i < abuffer.numberOfChannels; i++)
    channels.push(abuffer.getChannelData(i));

  while(pos < abuffer.length) {
    for(i = 0; i < numOfChan; i++) {
      sample = Math.max(-1, Math.min(1, channels[i][pos])); 
      sample = (0.5 + sample < 0 ? sample * 32768 : sample * 32767)|0; 
      view.setInt16(44 + offset, sample, true);
      offset += 2;
    }
    pos++;
  }

  return new Blob([buffer], {type: "audio/wav"});

  function setUint16(data: any) {
    view.setUint16(pos, data, true);
    pos += 2;
  }

  function setUint32(data: any) {
    view.setUint32(pos, data, true);
    pos += 4;
  }
}

// --- Main Transcribe Logic ---

async function transcribeWithGoogle(
  file: File, 
  settings: TranscriptionSettings,
  onStatusUpdate: (status: string) => void
): Promise<string> {
  onStatusUpdate('Декодирование аудио...');
  
  const arrayBuffer = await file.arrayBuffer();
  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

  const CHUNK_DURATION = 50; // Google Speech Sync API limit is ~60s
  const totalDuration = audioBuffer.duration;
  const chunksCount = Math.ceil(totalDuration / CHUNK_DURATION);
  let fullTranscript = '';

  const languageCode = settings.language === 'ru' ? 'ru-RU' : settings.language === 'en' ? 'en-US' : 'ru-RU';

  for (let i = 0; i < chunksCount; i++) {
    onStatusUpdate(`Распознавание: Часть ${i + 1} из ${chunksCount}...`);
    
    const start = i * CHUNK_DURATION;
    const end = Math.min((i + 1) * CHUNK_DURATION, totalDuration);
    
    const chunkBuffer = sliceAudioBuffer(audioBuffer, start, end, audioContext);
    const wavBlob = bufferToWav(chunkBuffer);
    const base64 = await blobToBase64(wavBlob);

    try {
      const response = await fetch(
        `https://speech.googleapis.com/v1/speech:recognize?key=${GOOGLE_SPEECH_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            config: {
              encoding: 'LINEAR16',
              sampleRateHertz: chunkBuffer.sampleRate,
              languageCode: languageCode,
              enableAutomaticPunctuation: true,
              model: 'default'
            },
            audio: {
              content: base64
            }
          })
        }
      );

      const data = await response.json();
      
      if (data.error) {
        console.error('Google API Error:', data.error);
        throw new Error(data.error.message);
      }

      const chunkTranscript = data.results
        ?.map((r: any) => r.alternatives[0]?.transcript)
        .join(' ') || '';
      
      fullTranscript += chunkTranscript + ' ';
    } catch (e) {
      console.error(`Error processing chunk ${i}:`, e);
      fullTranscript += ` [Ошибка распознавания части ${i+1}] `;
    }
  }

  return fullTranscript.trim() || 'Текст не распознан.';
}

export const TranscribePage: React.FC = () => {
  const navigate = useNavigate();
  
  // State
  const [activeTab, setActiveTab] = useState<'upload' | 'link'>('upload');
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkPreview, setLinkPreview] = useState<{title: string; duration: string} | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [isValidatingLink, setIsValidatingLink] = useState(false);
  const [settings, setSettings] = useState<TranscriptionSettings>({
    language: 'auto',
    enableTimestamps: false,
    enableDiarization: false,
  });
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusText, setStatusText] = useState('Создание задачи...');

  const linkTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Drag & Drop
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

  // Link Validation
  const validateLink = async (url: string) => {
    if (!url.trim()) {
      setLinkPreview(null);
      setLinkError(null);
      return;
    }

    setIsValidatingLink(true);
    setLinkError(null);
    setLinkPreview(null);

    // Mock validation logic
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

  const handleSubmit = async () => {
    if (!agreedToTerms) {
      alert('Пожалуйста, подтвердите права на контент');
      return;
    }

    setIsSubmitting(true);
    setStatusText("Подготовка...");

    try {
      const taskId = "task_" + Date.now();
      let resultText = '';

      // Real transcription for File
      if (activeTab === 'upload' && uploadedFile) {
        setStatusText("Обработка аудио...");
        resultText = await transcribeWithGoogle(
          uploadedFile.file, 
          settings,
          (s) => setStatusText(s)
        );
      } 
      // Fallback for Link (still mock as we can't fetch YouTube from browser easily without backend)
      else if (activeTab === 'link') {
        setStatusText("Обработка ссылки...");
        await new Promise(resolve => setTimeout(resolve, 1500));
        resultText = "Транскрибация по ссылке YouTube требует серверной части для скачивания аудио. В этой демо-версии реальная транскрибация доступна только при загрузке файлов (используется Google Speech-to-Text).";
      }

      const newTask: TranscriptionTask = {
        id: taskId,
        type: activeTab === 'upload' ? 'file' : 'link',
        title: activeTab === 'upload' ? uploadedFile!.file.name : (linkPreview?.title || linkUrl),
        source: activeTab === 'upload' ? uploadedFile!.file.name : linkUrl,
        status: 'completed', // Immediately completed for this demo flow
        progress: 100,
        result: resultText,
        createdAt: Date.now(),
        settings: {
          language: settings.language,
          timestamps: settings.enableTimestamps,
          diarization: settings.enableDiarization
        }
      };

      createTask(newTask);
      navigate(`/tasks/${taskId}`);

    } catch (error: any) {
      console.error(error);
      alert(`Ошибка транскрибации: ${error.message}`);
    } finally {
      setIsSubmitting(false);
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
    (activeTab === 'link' && linkUrl && linkPreview && !linkError)
  );

  return (
    <div className="min-h-full">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2 text-white">
            <Mic className="w-6 h-6 text-blue-500" />
            Транскрибация
          </h1>
          <p className="text-slate-400 mt-1">
            Загрузите файл для реальной транскрибации через Google Cloud Speech API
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
              className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-colors ${
                isDragActive 
                  ? 'border-blue-500 bg-blue-500/10' 
                  : 'border-slate-700 hover:border-slate-500 bg-slate-800/30'
              }`}
            >
              <input {...getInputProps()} />
              
              {uploadedFile ? (
                <div className="flex flex-col items-center">
                  <div className="w-16 h-16 bg-green-500/20 rounded-2xl flex items-center justify-center mb-4 text-green-400">
                    <FileVideo className="w-8 h-8" />
                  </div>
                  <p className="text-lg font-medium text-white">{uploadedFile.file.name}</p>
                  <p className="text-slate-400 mt-1">{formatFileSize(uploadedFile.file.size)}</p>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setUploadedFile(null);
                    }}
                    className="mt-4 text-red-400 hover:text-red-300 text-sm hover:underline"
                  >
                    Удалить и выбрать другой
                  </button>
                </div>
              ) : (
                <>
                  <Upload className="w-16 h-16 text-slate-500 mx-auto mb-4" />
                  <p className="text-lg mb-2 text-white">
                    {isDragActive ? 'Отпустите файл здесь' : 'Перетащите файл сюда'}
                  </p>
                  <p className="text-slate-400 mb-4">или нажмите для выбора</p>
                  <div className="flex gap-2 justify-center flex-wrap">
                      {['MP3', 'MP4', 'WAV', 'M4A', 'OGG', 'FLAC'].map(ext => (
                          <span key={ext} className="px-2 py-1 bg-slate-800 rounded text-xs text-slate-500">{ext}</span>
                      ))}
                  </div>
                  <p className="text-xs text-slate-600 mt-4">Максимум 2 GB</p>
                </>
              )}
            </div>
          </div>
        )}

        {/* Link Tab */}
        {activeTab === 'link' && (
          <div className="animate-fade-in">
            <div className="bg-slate-800/50 rounded-2xl p-6 border border-slate-700">
              <div className="relative">
                <LinkIcon className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="url"
                  value={linkUrl}
                  onChange={handleLinkChange}
                  placeholder="https://youtube.com/watch?v=..."
                  className="w-full pl-12 pr-12 py-4 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
                {isValidatingLink && (
                  <Loader2 className="absolute right-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-blue-400 animate-spin" />
                )}
                {linkPreview && !isValidatingLink && (
                  <CheckCircle className="absolute right-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-green-400" />
                )}
                {linkError && !isValidatingLink && (
                  <AlertCircle className="absolute right-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-red-400" />
                )}
              </div>

              {linkPreview && (
                <div className="mt-4 p-4 bg-slate-800 rounded-xl flex items-center gap-4 border border-slate-700">
                  <div className="w-12 h-12 bg-blue-900/30 rounded-lg flex items-center justify-center text-blue-400">
                    <Play className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="font-medium text-white">{linkPreview.title}</p>
                    <p className="text-sm text-slate-400">Длительность: {linkPreview.duration}</p>
                  </div>
                </div>
              )}

              <div className="mt-6">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Поддерживаемые платформы</p>
                <div className="flex flex-wrap gap-2">
                  {SUPPORTED_PLATFORMS.map((platform) => (
                    <div
                      key={platform.domain}
                      className="flex items-center gap-2 px-3 py-2 bg-slate-800 rounded-lg text-xs text-slate-300 border border-slate-700"
                    >
                      <span>{platform.icon}</span>
                      <span>{platform.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Settings */}
        <div className="bg-slate-800/30 rounded-2xl p-6 border border-slate-800">
          <div className="flex items-center gap-2 mb-4 text-slate-300 font-medium">
            <Settings className="w-5 h-5" />
            Настройки транскрибации
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm text-slate-400 mb-2">Язык аудио</label>
              <select
                value={settings.language}
                onChange={(e) => setSettings({...settings, language: e.target.value as any})}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              >
                <option value="auto">🌐 Автоопределение (RU)</option>
                <option value="ru">🇷🇺 Русский</option>
                <option value="en">🇬🇧 Английский</option>
              </select>
            </div>

            <div className="space-y-4 pt-1">
              <label className="flex items-center gap-3 cursor-pointer group">
                <div className="relative flex items-center">
                    <input
                        type="checkbox"
                        checked={settings.enableTimestamps}
                        onChange={(e) => setSettings({...settings, enableTimestamps: e.target.checked})}
                        className="peer sr-only"
                    />
                    <div className="w-10 h-6 bg-slate-700 rounded-full peer-checked:bg-blue-600 transition-colors"></div>
                    <div className="absolute left-1 top-1 w-4 h-4 bg-white rounded-full transition-transform peer-checked:translate-x-4"></div>
                </div>
                <span className="text-slate-300 text-sm group-hover:text-white transition-colors">Добавить таймкоды (Google)</span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer group">
                <div className="relative flex items-center">
                    <input
                        type="checkbox"
                        checked={settings.enableDiarization}
                        onChange={(e) => setSettings({...settings, enableDiarization: e.target.checked})}
                        className="peer sr-only"
                    />
                    <div className="w-10 h-6 bg-slate-700 rounded-full peer-checked:bg-blue-600 transition-colors"></div>
                    <div className="absolute left-1 top-1 w-4 h-4 bg-white rounded-full transition-transform peer-checked:translate-x-4"></div>
                </div>
                <span className="text-slate-300 text-sm group-hover:text-white transition-colors">Разделить по спикерам (Beta)</span>
              </label>
            </div>
          </div>
        </div>

        {/* Action */}
        <div>
          <label className="flex items-start gap-3 mb-6 cursor-pointer">
            <input
              type="checkbox"
              checked={agreedToTerms}
              onChange={(e) => setAgreedToTerms(e.target.checked)}
              className="mt-1 w-4 h-4 rounded border-slate-600 bg-slate-800 text-blue-500 focus:ring-blue-500 focus:ring-offset-0"
            />
            <span className="text-slate-400 text-sm">
              Я подтверждаю, что имею права на транскрибацию данного контента.
            </span>
          </label>

          <button
            onClick={handleSubmit}
            disabled={!canSubmit || isSubmitting}
            className={`w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition-all ${
              canSubmit && !isSubmitting
                ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/25'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                {statusText}
              </>
            ) : (
              <>
                <Mic className="w-5 h-5" />
                Начать транскрибацию
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
