export interface TranscriptionTask {
  id: string;
  type: 'file' | 'link';
  title: string;
  source: string; // Filename or URL
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  result?: string;
  createdAt: number;
  settings: {
    language: string;
    timestamps: boolean;
    diarization: boolean;
  };
}

const STORAGE_KEY = 'transcribeflow_tasks';

export const getTasks = (): TranscriptionTask[] => {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored ? JSON.parse(stored) : [];
};

export const getTaskById = (id: string): TranscriptionTask | undefined => {
  const tasks = getTasks();
  return tasks.find(t => t.id === id);
};

export const createTask = (task: TranscriptionTask) => {
  const tasks = getTasks();
  tasks.unshift(task); // Add to top
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
};

export const updateTask = (id: string, updates: Partial<TranscriptionTask>) => {
  const tasks = getTasks();
  const index = tasks.findIndex(t => t.id === id);
  if (index !== -1) {
    tasks[index] = { ...tasks[index], ...updates };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }
};

export const deleteTask = (id: string) => {
  const tasks = getTasks();
  const newTasks = tasks.filter(t => t.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(newTasks));
};

export const MOCK_RESULT_TEXT = `Привет! Это демонстрация работы сервиса TranscribeFlow.

Наш сервис позволяет автоматически расшифровывать аудио и видео файлы с высокой точностью. Мы поддерживаем русский и английский языки.

Вы можете загружать файлы напрямую или вставлять ссылки с популярных платформ: YouTube, RuTube, Дзен, Google Drive и Яндекс Диск.

После обработки вы получите чистый текст с пунктуацией, разбитый на абзацы. Результат можно скачать в форматах TXT, DOCX или PDF.

Спасибо за использование TranscribeFlow!`;
