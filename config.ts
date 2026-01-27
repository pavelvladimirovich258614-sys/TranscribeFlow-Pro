export const CONFIG = {
  // Backend API URL (Default to localhost for development)
  API_BASE_URL: 'http://localhost:8000',
  
  // Frontend Limits (Visual only, backend handles actual limits)
  MAX_FILE_SIZE_MB: 2048,
  
  // Supported formats for UI filtering
  SUPPORTED_AUDIO: ['.mp3', '.wav', '.m4a', '.ogg', '.flac', '.webm'],
  SUPPORTED_VIDEO: ['.mp4', '.mov', '.mkv', '.avi'],
  
  // Polling interval in ms
  POLLING_INTERVAL: 2000,
};