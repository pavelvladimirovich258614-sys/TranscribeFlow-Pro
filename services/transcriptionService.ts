import { CONFIG } from '../config';
import { updateTask, TranscriptionTask } from './taskService';

// --- API Client Implementation ---

export interface PlatformInfo {
  platform: 'youtube' | 'rutube' | 'dzen' | 'vk' | 'google_drive' | 'yandex_disk' | 'direct' | 'unknown';
  name: string;
  icon: string;
}

/**
 * Uploads a file to the backend for transcription
 */
export async function transcribeFile(
  file: File, 
  settings: { language: string; includeTimestamps: boolean; includeSpeakers: boolean },
  onProgress?: (percent: number, status: string) => void
): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('language', settings.language);
  formData.append('include_timestamps', String(settings.includeTimestamps));
  formData.append('include_speakers', String(settings.includeSpeakers));

  try {
    // 1. Initiate Upload
    if (onProgress) onProgress(0, 'Загрузка файла на сервер...');
    
    const response = await fetch(`${CONFIG.API_BASE_URL}/api/v1/transcribe/file`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.detail || 'Ошибка загрузки файла');
    }

    const data = await response.json();
    const taskId = data.task_id;

    // 2. Poll for completion
    return await pollTaskStatus(taskId, onProgress);

  } catch (error: any) {
    console.error("Transcription Error:", error);
    throw new Error(error.message || "Ошибка соединения с сервером");
  }
}

/**
 * Submits a URL to the backend for transcription
 */
export async function transcribeFromUrl(
  url: string,
  settings: { language: string; includeTimestamps: boolean; includeSpeakers: boolean },
  onProgress?: (percent: number, status: string) => void
): Promise<string> {
  try {
    if (onProgress) onProgress(0, 'Отправка ссылки...');

    const response = await fetch(`${CONFIG.API_BASE_URL}/api/v1/transcribe/url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: url,
        language: settings.language,
        include_timestamps: settings.includeTimestamps,
        include_speakers: settings.includeSpeakers,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.detail || 'Ошибка отправки ссылки');
    }

    const data = await response.json();
    const taskId = data.task_id;

    // 2. Poll for completion
    return await pollTaskStatus(taskId, onProgress);

  } catch (error: any) {
    console.error("Transcription Error:", error);
    throw new Error(error.message || "Ошибка соединения с сервером");
  }
}

/**
 * Polls the backend for task status updates
 */
async function pollTaskStatus(
  taskId: string, 
  onProgress?: (percent: number, status: string) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const checkStatus = async () => {
      try {
        const response = await fetch(`${CONFIG.API_BASE_URL}/api/v1/tasks/${taskId}`);
        
        if (!response.ok) {
           // If 404, maybe task hasn't propagated yet, but usually it's an error
           if (response.status === 404) throw new Error("Задача не найдена");
           throw new Error("Ошибка проверки статуса");
        }

        const taskData = await response.json();

        // Update local progress callback
        if (onProgress) {
          onProgress(taskData.progress, taskData.message || mapStatusToMessage(taskData.status));
        }

        // Update Global Task Store (for persistence across pages)
        updateTask(taskId, {
          status: taskData.status,
          progress: taskData.progress,
          message: taskData.message,
          result: taskData.result,
          error: taskData.error
        });

        if (taskData.status === 'completed') {
          resolve(taskData.task_id); // Return ID, caller can fetch result or use local store
        } else if (taskData.status === 'failed') {
          reject(new Error(taskData.error || 'Ошибка обработки задачи'));
        } else {
          // Continue polling
          setTimeout(checkStatus, CONFIG.POLLING_INTERVAL);
        }

      } catch (error) {
        reject(error);
      }
    };

    checkStatus();
  });
}

/**
 * Helpers
 */

function mapStatusToMessage(status: string): string {
  switch (status) {
    case 'pending': return 'В очереди...';
    case 'downloading': return 'Скачивание материалов...';
    case 'extracting': return 'Извлечение аудио...';
    case 'transcribing': return 'Распознавание речи...';
    case 'processing': return 'Обработка текста...';
    case 'completed': return 'Готово';
    case 'failed': return 'Ошибка';
    default: return 'Обработка...';
  }
}

export function detectPlatform(url: string): PlatformInfo {
  const urlLower = url.toLowerCase();
  
  if (urlLower.includes('youtube.com') || urlLower.includes('youtu.be')) 
    return { platform: 'youtube', name: 'YouTube', icon: '🎬' };
  
  if (urlLower.includes('rutube.ru')) 
    return { platform: 'rutube', name: 'RuTube', icon: '📺' };
  
  if (urlLower.includes('dzen.ru') || urlLower.includes('zen.yandex')) 
    return { platform: 'dzen', name: 'Дзен', icon: '🎯' };
    
  if (urlLower.includes('vk.com') || urlLower.includes('vkvideo.ru')) 
    return { platform: 'vk', name: 'VK Video', icon: '📱' };
    
  if (urlLower.includes('drive.google.com')) 
    return { platform: 'google_drive', name: 'Google Drive', icon: '📁' };
    
  if (urlLower.includes('disk.yandex') || urlLower.includes('yadi.sk')) 
    return { platform: 'yandex_disk', name: 'Яндекс.Диск', icon: '💾' };
    
  if (/\.(mp3|mp4|wav|m4a|webm|ogg|flac)(\?|$)/i.test(url)) 
    return { platform: 'direct', name: 'Прямая ссылка', icon: '🔗' };
  
  return { platform: 'unknown', name: 'Неизвестно', icon: '🌐' };
}