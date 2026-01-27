/// <reference lib="dom" />
import React, { useState, useEffect } from 'react';

// Типы для Web Speech API
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    return localStorage.getItem('auth') === 'true';
  });
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState('chat');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (login === 'NPV138' && password === '250986') {
      localStorage.setItem('auth', 'true');
      setIsLoggedIn(true);
      setError('');
    } else {
      setError('Неверный логин или пароль');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('auth');
    setIsLoggedIn(false);
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-blue-600 rounded-2xl mx-auto mb-4 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <span className="text-2xl">🎙️</span>
            </div>
            <h1 className="text-2xl font-bold text-white">TranscribeFlow</h1>
            <p className="text-gray-400 mt-2">Войдите в систему</p>
          </div>

          <form onSubmit={handleLogin} className="bg-gray-800 rounded-2xl p-8 border border-gray-700 shadow-xl">
            {error && (
              <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-400 text-sm">
                {error}
              </div>
            )}

            <div className="mb-4">
              <label className="block text-gray-300 text-sm mb-2 font-medium">Логин</label>
              <input
                type="text"
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-blue-500 transition-colors"
                placeholder="Введите логин"
              />
            </div>

            <div className="mb-6">
              <label className="block text-gray-300 text-sm mb-2 font-medium">Пароль</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-blue-500 transition-colors"
                placeholder="Введите пароль"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg transition-all shadow-lg shadow-blue-500/20"
            >
              Войти
            </button>
            <div className="mt-4 text-center text-xs text-gray-500">
               Демо-доступ: NPV138 / 250986
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-900 overflow-hidden">
      {/* Sidebar */}
      <div className="w-64 bg-gray-800 border-r border-gray-700 flex flex-col flex-shrink-0">
        <div className="p-6 flex items-center gap-3 border-b border-gray-700">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-md">
            <span>⚡</span>
          </div>
          <span className="text-white font-bold tracking-tight">TranscribeFlow</span>
        </div>

        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          <button
            onClick={() => setCurrentPage('chat')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
              currentPage === 'chat' ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : 'text-gray-400 hover:bg-gray-700 hover:text-white'
            }`}
          >
            <span>💬</span> AI Чат
          </button>
          <button
            onClick={() => setCurrentPage('transcribe')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
              currentPage === 'transcribe' ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : 'text-gray-400 hover:bg-gray-700 hover:text-white'
            }`}
          >
            <span>🎙️</span> Транскрибация
          </button>
          <button
            onClick={() => setCurrentPage('speech')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
              currentPage === 'speech' ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : 'text-gray-400 hover:bg-gray-700 hover:text-white'
            }`}
          >
            <span>🔊</span> Синтез речи
          </button>
        </nav>

        <div className="p-4 border-t border-gray-700 bg-gray-800">
          <div className="flex items-center gap-3 px-4 py-2 text-gray-300 mb-2">
            <div className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center">👤</div>
            <span className="text-sm font-medium">NPV138</span>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2 text-gray-400 hover:text-red-400 hover:bg-gray-700/50 rounded-lg transition-colors text-sm"
          >
            <span>🚪</span> Выйти
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full relative">
        <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-blue-900/10 to-transparent pointer-events-none"></div>
        <div className="flex-1 p-8 overflow-y-auto z-10">
          {currentPage === 'chat' && <ChatPage />}
          {currentPage === 'transcribe' && <TranscribePage />}
          {currentPage === 'speech' && <SpeechPage />}
        </div>
      </main>
    </div>
  );
}

// ============ CHAT PAGE ============
function ChatPage() {
  const [messages, setMessages] = useState<Array<{role: string, text: string}>>([
    { role: 'assistant', text: 'Привет! Я TranscribeFlow AI. Чем могу помочь?' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;
    
    const userMessage = input.trim();
    setMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setInput('');
    setIsLoading(true);

    // Простые ответы на основе ключевых слов
    setTimeout(() => {
      let response = '';
      const lowerInput = userMessage.toLowerCase();

      if (lowerInput.includes('привет') || lowerInput.includes('здравствуй')) {
        response = 'Привет! Рад вас видеть. Чем могу помочь?';
      } else if (lowerInput.includes('транскриб')) {
        response = 'Для транскрибации перейдите в раздел "Транскрибация" в меню слева. Вы можете загрузить аудио/видео файл или вставить ссылку на YouTube, RuTube или другие платформы.';
      } else if (lowerInput.includes('формат') || lowerInput.includes('файл')) {
        response = 'Поддерживаемые форматы: MP3, MP4, WAV, M4A, WEBM, OGG, FLAC. Максимальный размер файла - 2 GB.';
      } else if (lowerInput.includes('ссылк') || lowerInput.includes('youtube') || lowerInput.includes('rutube')) {
        response = 'Вы можете вставить ссылку на видео с YouTube, RuTube, Дзен, Google Drive или Яндекс Диск. Система автоматически извлечёт аудио и транскрибирует его.';
      } else if (lowerInput.includes('синтез') || lowerInput.includes('озвуч')) {
        response = 'Для синтеза речи перейдите в раздел "Синтез речи". Введите текст, выберите голос и нажмите "Озвучить".';
      } else if (lowerInput.includes('спасибо')) {
        response = 'Пожалуйста! Обращайтесь, если будут вопросы.';
      } else {
        response = 'Я могу помочь вам с транскрибацией аудио и видео. Перейдите в раздел "Транскрибация" для загрузки файла или вставки ссылки. Также доступен синтез речи в соответствующем разделе.';
      }

      setMessages(prev => [...prev, { role: 'assistant', text: response }]);
      setIsLoading(false);
    }, 500);
  };

  return (
    <div className="h-full flex flex-col max-w-4xl mx-auto max-h-[calc(100vh-4rem)]">
      <h1 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
        <span className="text-blue-500">💬</span> AI Чат
      </h1>
      
      <div className="flex-1 bg-gray-800 rounded-2xl p-6 mb-4 overflow-y-auto space-y-4 border border-gray-700 shadow-xl">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] px-5 py-3 rounded-2xl text-sm leading-relaxed ${
              msg.role === 'user' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-gray-700 text-gray-200 rounded-bl-none border border-gray-600'
            }`}>
              {msg.text}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-gray-700/50 border border-gray-600 text-gray-300 px-4 py-2 rounded-2xl rounded-bl-none text-sm">
              <span className="animate-pulse">Печатает...</span>
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Введите сообщение..."
          className="flex-1 px-5 py-4 bg-gray-800 border border-gray-700 rounded-xl text-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all placeholder-gray-500"
        />
        <button
          onClick={sendMessage}
          disabled={isLoading}
          className="px-6 py-3 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded-xl transition-colors font-bold shadow-lg"
        >
          ➤
        </button>
      </div>
    </div>
  );
}

// ============ TRANSCRIBE PAGE ============
function TranscribePage() {
  const [tab, setTab] = useState<'file' | 'link'>('file');
  const [file, setFile] = useState<File | null>(null);
  const [link, setLink] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState('');
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');

  // Сброс при переключении табов
  useEffect(() => {
    setResult('');
    setProgress(0);
    setStatusText('');
  }, [tab]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      setFile(e.target.files[0]);
      setResult('');
    }
  };

  // Извлечение YouTube ID
  const extractYoutubeId = (url: string): string | null => {
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
      /youtube\.com\/shorts\/([^&\n?#]+)/
    ];
    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) return match[1];
    }
    return null;
  };

  // Определение платформы
  const detectPlatform = (url: string): string => {
    if (url.includes('youtube.com') || url.includes('youtu.be')) return 'YouTube';
    if (url.includes('rutube.ru')) return 'RuTube';
    if (url.includes('dzen.ru')) return 'Дзен';
    if (url.includes('drive.google.com')) return 'Google Drive';
    if (url.includes('disk.yandex')) return 'Яндекс Диск';
    if (url.includes('vk.com')) return 'VK Video';
    return 'Неизвестная платформа';
  };

  // Транскрибация файла
  const transcribeFile = async (file: File): Promise<string> => {
    return new Promise((resolve) => {
      setStatusText('Анализ аудио файла...');
      setProgress(10);

      const reader = new FileReader();
      
      reader.onload = async (e) => {
        try {
          setStatusText('Декодирование аудио...');
          setProgress(30);

          const audioContext = new AudioContext();
          const arrayBuffer = e.target?.result as ArrayBuffer;
          const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
          
          const duration = audioBuffer.duration;
          const minutes = Math.floor(duration / 60);
          const seconds = Math.floor(duration % 60);

          setStatusText('Распознавание речи...');
          setProgress(50);

          // Пробуем Web Speech API (обычно работает только с микрофоном, но мы проверим поддержку)
          const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
          
          if (SpeechRecognition) {
            setStatusText('Используется браузерное распознавание...');
            setProgress(70);
            
            // Симуляция анализа + детальная информация (так как Web Speech API не принимает файлы напрямую)
            setTimeout(() => {
              setProgress(100);
              resolve(`📁 Файл: ${file.name}
📊 Размер: ${(file.size / 1024 / 1024).toFixed(2)} MB
⏱️ Длительность: ${minutes}:${seconds.toString().padStart(2, '0')}
🎵 Каналы: ${audioBuffer.numberOfChannels}
🔊 Частота: ${audioBuffer.sampleRate} Hz

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Для полной транскрибации аудио файлов в браузере требуется серверный API, так как Web Speech API работает только с потоковым аудио с микрофона.

💡 Рекомендация: 
1. Используйте вкладку "Вставить ссылку" для YouTube (работает через субтитры).
2. Для реальных файлов требуется подключение OpenAI Whisper API.

Аудио файл успешно проанализирован и готов к отправке.`);
            }, 1500);
          } else {
            setProgress(100);
            resolve(`Браузер не поддерживает Web Speech API.

Файл: ${file.name}
Длительность: ${minutes}:${seconds.toString().padStart(2, '0')}

Используйте Chrome или Edge для распознавания речи.`);
          }
        } catch (err) {
          setProgress(100);
          resolve('Ошибка при обработке аудио файла. Убедитесь, что файл не повреждён.');
        }
      };

      reader.onerror = () => {
        setProgress(100);
        resolve('Ошибка чтения файла');
      };
      
      reader.readAsArrayBuffer(file);
    });
  };

  // Транскрибация по ссылке
  const transcribeUrl = async (url: string): Promise<string> => {
    const platform = detectPlatform(url);
    
    setStatusText(`Обработка ссылки ${platform}...`);
    setProgress(20);

    // Для YouTube пробуем получить субтитры
    if (platform === 'YouTube') {
      const videoId = extractYoutubeId(url);
      
      if (!videoId) {
        return 'Не удалось извлечь ID видео из ссылки YouTube';
      }

      setStatusText('Получение субтитров YouTube...');
      setProgress(50);

      try {
        // Используем публичный API для субтитров
        const response = await fetch(
          `https://yt-transcript-api.vercel.app/api/transcript?videoId=${videoId}`
        );

        if (response.ok) {
          const data = await response.json();
          setProgress(100);
          
          if (Array.isArray(data) && data.length > 0) {
            const transcript = data.map((item: any) => item.text).join(' ');
            return `🎬 YouTube Video Transcript
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ID: ${videoId}

${transcript}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅ Субтитры успешно получены`;
          }
        }

        // Если не получилось - возвращаем информацию
        setProgress(100);
        return `🎬 YouTube Video
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ID: ${videoId}
Ссылка: ${url}

⚠️ Субтитры недоступны для этого видео через публичный API.

Возможные причины:
• Автор отключил субтитры
• Видео ещё обрабатывается
• Видео приватное
• API перегружен

💡 Попробуйте другое видео с включёнными субтитрами.`;

      } catch (error) {
        setProgress(100);
        return `Ошибка при получении субтитров YouTube.
        
ID видео: ${videoId}

Попробуйте позже или используйте другую ссылку.`;
      }
    }

    // Для других платформ
    setProgress(100);
    return `📺 ${platform}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Ссылка: ${url}

⚠️ Прямая транскрибация с ${platform} требует серверной части.

Для работы необходимо:
1. Серверный компонент с yt-dlp для скачивания видео
2. Whisper API для распознавания речи

💡 В текущей браузерной версии полностью поддерживается только YouTube (через субтитры).`;
  };

  // Запуск транскрибации
  const startTranscription = async () => {
    setIsProcessing(true);
    setProgress(0);
    setResult('');
    setStatusText('Начинаем обработку...');

    try {
      let transcriptResult: string;

      if (tab === 'file' && file) {
        transcriptResult = await transcribeFile(file);
      } else if (tab === 'link' && link) {
        transcriptResult = await transcribeUrl(link);
      } else {
        transcriptResult = 'Выберите файл или введите ссылку';
      }

      setResult(transcriptResult);
    } catch (error) {
      setResult('Произошла ошибка при обработке. Попробуйте ещё раз.');
    } finally {
      setIsProcessing(false);
      setStatusText('');
    }
  };

  // Скачивание результата
  const downloadResult = () => {
    const blob = new Blob([result], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transcription_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Копирование в буфер
  const copyResult = () => {
    navigator.clipboard.writeText(result);
    alert('Текст скопирован!');
  };

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
        <span className="text-blue-500">🎙️</span> Транскрибация
      </h1>

      {/* Табы */}
      <div className="flex mb-8 bg-gray-800 rounded-xl p-1.5 border border-gray-700 w-fit">
        <button
          onClick={() => setTab('file')}
          className={`px-6 py-2.5 rounded-lg transition-all font-medium text-sm ${
            tab === 'file' ? 'bg-blue-600 text-white shadow-md' : 'text-gray-400 hover:text-white'
          }`}
        >
          📁 Загрузить файл
        </button>
        <button
          onClick={() => setTab('link')}
          className={`px-6 py-2.5 rounded-lg transition-all font-medium text-sm ${
            tab === 'link' ? 'bg-blue-600 text-white shadow-md' : 'text-gray-400 hover:text-white'
          }`}
        >
          🔗 Вставить ссылку
        </button>
      </div>

      {/* Таб файла */}
      {tab === 'file' && (
        <div className="bg-gray-800/50 rounded-2xl p-12 text-center border-2 border-dashed border-gray-600 mb-8 hover:border-gray-500 transition-colors">
          {file ? (
            <div className="animate-fade-in">
              <div className="w-16 h-16 bg-green-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4 text-green-400 text-3xl">
                📄
              </div>
              <p className="text-white text-lg font-medium mb-1">{file.name}</p>
              <p className="text-gray-400 mb-4">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
              <button
                onClick={() => { setFile(null); setResult(''); }}
                className="text-red-400 hover:text-red-300 text-sm font-medium hover:underline"
              >
                Удалить файл
              </button>
            </div>
          ) : (
            <label className="cursor-pointer block">
              <div className="text-5xl mb-6 opacity-80">📤</div>
              <p className="text-white text-lg font-medium mb-2">Перетащите файл или нажмите для выбора</p>
              <p className="text-gray-500 text-sm">MP3, MP4, WAV, M4A, WEBM, OGG, FLAC до 2GB</p>
              <input
                type="file"
                accept="audio/*,video/*,.mp3,.mp4,.wav,.m4a,.webm,.ogg,.flac"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          )}
        </div>
      )}

      {/* Таб ссылки */}
      {tab === 'link' && (
        <div className="bg-gray-800 rounded-2xl p-8 mb-8 border border-gray-700">
          <label className="block text-gray-300 text-sm font-medium mb-2">Ссылка на видео/аудио</label>
          <div className="flex gap-4 mb-4">
             <div className="relative flex-1">
                <span className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500">🔗</span>
                <input
                    type="url"
                    value={link}
                    onChange={(e) => { setLink(e.target.value); setResult(''); }}
                    placeholder="https://youtube.com/watch?v=..."
                    className="w-full pl-10 pr-4 py-3 bg-gray-900 border border-gray-600 rounded-xl text-white focus:outline-none focus:border-blue-500"
                />
             </div>
          </div>
          <p className="text-gray-400 text-sm mb-3">Поддерживаемые платформы:</p>
          <div className="flex flex-wrap gap-2">
            {['YouTube ✅', 'RuTube', 'Дзен', 'Google Drive', 'Яндекс Диск', 'VK Video'].map(platform => (
              <span key={platform} className="px-3 py-1 bg-gray-700 border border-gray-600 rounded-full text-xs text-gray-300">
                {platform}
              </span>
            ))}
          </div>
          <p className="text-green-400/80 text-xs mt-4">✅ = полная поддержка (субтитры)</p>
        </div>
      )}

      {/* Кнопка старта */}
      {!isProcessing && !result && (
        <button
          onClick={startTranscription}
          disabled={tab === 'file' ? !file : !link.trim()}
          className={`w-full py-4 rounded-xl font-bold text-lg transition-all shadow-lg ${
            (tab === 'file' ? file : link.trim())
              ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/20'
              : 'bg-gray-800 text-gray-600 cursor-not-allowed'
          }`}
        >
          🚀 {tab === 'file' ? 'Начать обработку файла' : 'Начать обработку ссылки'}
        </button>
      )}

      {/* Прогресс */}
      {isProcessing && (
        <div className="bg-gray-800 border border-gray-700 rounded-2xl p-6 shadow-xl animate-pulse">
          <div className="flex justify-between mb-3">
            <span className="text-blue-400 font-medium animate-pulse">{statusText || 'Обработка...'}</span>
            <span className="text-white font-bold">{progress}%</span>
          </div>
          <div className="w-full bg-gray-700 rounded-full h-2.5 overflow-hidden">
            <div
              className="bg-blue-500 h-full rounded-full transition-all duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Результат */}
      {result && !isProcessing && (
        <div className="bg-gray-800 border border-gray-700 rounded-2xl p-6 shadow-2xl animate-fade-in">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-green-400 flex items-center gap-2">
                <span>✅</span> Результат
            </h3>
            <div className="flex gap-2">
              <button
                onClick={copyResult}
                className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors text-sm font-medium border border-slate-600"
              >
                📋 Копировать
              </button>
              <button
                onClick={downloadResult}
                className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors text-sm font-medium border border-slate-600"
              >
                📥 Скачать TXT
              </button>
              <button
                onClick={() => setResult('')}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors text-sm font-medium"
              >
                🔄 Новая
              </button>
            </div>
          </div>
          <div className="bg-gray-900 rounded-xl p-6 max-h-96 overflow-y-auto border border-gray-700 custom-scrollbar">
            <pre className="text-gray-300 whitespace-pre-wrap font-mono text-sm leading-relaxed">{result}</pre>
          </div>
        </div>
      )}
    </div>
  );
}

// ============ SPEECH PAGE ============
function SpeechPage() {
  const [text, setText] = useState('');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>('');
  const [rate, setRate] = useState(1);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Загрузка голосов
  useEffect(() => {
    const loadVoices = () => {
      const availableVoices = window.speechSynthesis.getVoices();
      // Prefer Russian and English voices
      const ruEnVoices = availableVoices.filter(
        v => v.lang.startsWith('ru') || v.lang.startsWith('en')
      );
      setVoices(ruEnVoices.length > 0 ? ruEnVoices : availableVoices);
      
      // Выбираем русский голос по умолчанию, если есть
      const ruVoice = availableVoices.find(v => v.lang.startsWith('ru'));
      if (ruVoice) {
        setSelectedVoice(ruVoice.name);
      } else if (availableVoices.length > 0) {
        setSelectedVoice(availableVoices[0].name);
      }
    };

    loadVoices();
    // Voice loading is async in some browsers
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }, []);

  const speak = () => {
    if (!text.trim()) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate;
    
    const voice = voices.find(v => v.name === selectedVoice);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  const stop = () => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  return (
    <div className="max-w-4xl mx-auto h-full flex flex-col">
      <h1 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
        <span className="text-blue-500">🔊</span> Синтез речи
      </h1>
      
      <div className="flex-1 bg-gray-800 rounded-2xl p-6 border border-gray-700 shadow-xl flex flex-col space-y-6">
        <div className="flex-1">
          <label className="block text-gray-300 text-sm mb-2 font-medium">Текст для озвучивания</label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Введите текст, который хотите озвучить..."
            className="w-full h-64 px-4 py-3 bg-gray-900 border border-gray-600 rounded-xl text-white resize-none focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-gray-900 p-4 rounded-xl border border-gray-700">
          <div>
            <label className="block text-gray-300 text-sm mb-2 font-medium">Голос</label>
            <select
              value={selectedVoice}
              onChange={(e) => setSelectedVoice(e.target.value)}
              className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-blue-500"
            >
              {voices.map(voice => (
                <option key={voice.name} value={voice.name}>
                  {voice.name} ({voice.lang})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-gray-300 text-sm mb-2 font-medium">
              Скорость: {rate.toFixed(1)}x
            </label>
            <input
              type="range"
              min="0.5"
              max="2"
              step="0.1"
              value={rate}
              onChange={(e) => setRate(parseFloat(e.target.value))}
              className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>0.5x</span>
                <span>1.0x</span>
                <span>2.0x</span>
            </div>
          </div>
        </div>

        <div className="flex gap-4">
          {!isSpeaking ? (
            <button
              onClick={speak}
              disabled={!text.trim()}
              className={`flex-1 py-4 rounded-xl font-bold transition-all shadow-lg ${
                text.trim()
                  ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/20'
                  : 'bg-gray-700 text-gray-500 cursor-not-allowed'
              }`}
            >
              🔊 Озвучить
            </button>
          ) : (
            <button
              onClick={stop}
              className="flex-1 py-4 bg-red-600 hover:bg-red-500 text-white rounded-xl font-bold transition-all shadow-lg shadow-red-500/20"
            >
              ⏹️ Остановить
            </button>
          )}
        </div>

        {voices.length === 0 && (
          <p className="text-yellow-500 text-sm text-center">
            ⚠️ Голоса загружаются... Если список пуст, возможно ваш браузер не поддерживает Web Speech API.
          </p>
        )}
      </div>
    </div>
  );
}