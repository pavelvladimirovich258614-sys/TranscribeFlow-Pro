export interface TranscriptionTask {
  id: string;
  type: 'file' | 'link';
  title: string;
  source: string; // Filename or URL
  status: 'pending' | 'downloading' | 'extracting' | 'transcribing' | 'processing' | 'completed' | 'failed';
  progress: number;
  message?: string; // Status message from backend
  result?: string;
  createdAt: string; // ISO String
  error?: string;
  metadata?: {
    duration?: number;
    platform?: string;
    language?: string;
    [key: string]: any;
  };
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
  // Avoid duplicates
  if (!tasks.find(t => t.id === task.id)) {
    tasks.unshift(task);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }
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