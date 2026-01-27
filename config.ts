export const CONFIG = {
  // Google Speech API Key
  // ВНИМАНИЕ: В реальном продакшене ключи не должны храниться на фронтенде!
  GOOGLE_SPEECH_API_KEY: 'AIzaSyCLVBS70qZVMxTYrp00ofbUbOe7YiQR4x4', 
  
  // Лимиты
  MAX_FILE_SIZE_MB: 2048,
  CHUNK_DURATION_SEC: 55, // Google API имеет лимит ~60 сек для синхронных запросов
  
  // Поддерживаемые форматы
  SUPPORTED_AUDIO: ['audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/flac', 'audio/m4a', 'audio/webm'],
  SUPPORTED_VIDEO: ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime', 'video/x-matroska'],
  
  // Языки
  DEFAULT_LANGUAGE: 'ru-RU',
  ALTERNATIVE_LANGUAGES: ['en-US'],
};