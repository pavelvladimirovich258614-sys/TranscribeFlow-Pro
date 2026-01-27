import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';
import { CONFIG } from '../config';

// --- Types ---

export interface PlatformInfo {
  platform: 'youtube' | 'rutube' | 'dzen' | 'vk' | 'google_drive' | 'yandex_disk' | 'direct' | 'unknown';
  name: string;
  icon: string;
  videoId?: string;
}

// --- FFmpeg Instance ---
const ffmpeg = new FFmpeg();

// --- 1. Audio Extraction & Processing ---

async function extractAudioFromVideo(file: File): Promise<Blob> {
  // Try using AudioContext first as it's much faster/lighter for supported containers
  try {
     const arrayBuffer = await file.arrayBuffer();
     const audioContext = new AudioContext();
     // If decodeAudioData works, we can skip FFmpeg (browser native decoding)
     const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
     return audioBufferToWav(audioBuffer); 
  } catch (e) {
     console.log("Browser decoding failed, falling back to FFmpeg...", e);
  }

  // Fallback to FFmpeg (WASM)
  if (!ffmpeg.loaded) {
    try {
        await ffmpeg.load({
            coreURL: await toBlobURL('https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.js', 'text/javascript'),
            wasmURL: await toBlobURL('https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.wasm', 'application/wasm'),
        });
    } catch (e) {
        throw new Error("Не удалось загрузить FFmpeg. Убедитесь, что браузер поддерживает SharedArrayBuffer или используйте совместимый файл.");
    }
  }
  
  const inputName = 'input_video';
  const outputName = 'output.wav';
  
  await ffmpeg.writeFile(inputName, await fetchFile(file));
  
  // Convert to 16kHz Mono WAV (ideal for Google Speech)
  await ffmpeg.exec([
    '-i', inputName,
    '-vn',                    // drop video
    '-acodec', 'pcm_s16le',   // encoding
    '-ar', '16000',           // rate
    '-ac', '1',               // channels
    outputName
  ]);
  
  const data = await ffmpeg.readFile(outputName);
  return new Blob([data], { type: 'audio/wav' });
}

async function splitAudioIntoChunks(audioBlob: Blob, chunkDurationSec: number = 55): Promise<Blob[]> {
  const arrayBuffer = await audioBlob.arrayBuffer();
  const audioContext = new AudioContext();
  const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
  
  const sampleRate = audioBuffer.sampleRate;
  const totalDuration = audioBuffer.duration;
  const chunks: Blob[] = [];
  
  for (let start = 0; start < totalDuration; start += chunkDurationSec) {
    const end = Math.min(start + chunkDurationSec, totalDuration);
    const chunkLength = Math.floor((end - start) * sampleRate);
    const startSample = Math.floor(start * sampleRate);
    
    const chunkBuffer = audioContext.createBuffer(1, chunkLength, sampleRate);
    const channelData = audioBuffer.getChannelData(0).slice(startSample, startSample + chunkLength);
    chunkBuffer.copyToChannel(channelData, 0);
    
    const wavBlob = audioBufferToWav(chunkBuffer);
    chunks.push(wavBlob);
  }
  
  return chunks;
}

function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;
  
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataLength = buffer.length * blockAlign;
  const bufferLength = 44 + dataLength;
  
  const arrayBuffer = new ArrayBuffer(bufferLength);
  const view = new DataView(arrayBuffer);
  
  // WAV header
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeString(view, 36, 'data');
  view.setUint32(40, dataLength, true);
  
  // Audio data
  const channelData = buffer.getChannelData(0);
  let offset = 44;
  for (let i = 0; i < channelData.length; i++) {
    const sample = Math.max(-1, Math.min(1, channelData[i]));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
    offset += 2;
  }
  
  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(',')[1]);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// --- 2. Google Speech API ---

async function transcribeChunk(audioBlob: Blob): Promise<string> {
  const base64 = await blobToBase64(audioBlob);
  
  const response = await fetch(
    `https://speech.googleapis.com/v1/speech:recognize?key=${CONFIG.GOOGLE_SPEECH_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        config: {
          encoding: 'LINEAR16',
          // sampleRateHertz: 16000, // Optional if inside WAV header, but good to be safe. We used AudioContext which might vary, but bufferToWav preserves it.
          languageCode: CONFIG.DEFAULT_LANGUAGE,
          enableAutomaticPunctuation: true,
          model: 'default'
        },
        audio: { content: base64 }
      })
    }
  );
  
  const data = await response.json();
  
  if (data.error) {
    throw new Error(`API Error: ${data.error.message}`);
  }
  
  return data.results
    ?.map((r: any) => r.alternatives[0]?.transcript)
    .filter(Boolean)
    .join(' ') || '';
}

// --- 3. Platform Detection & URL Handling ---

export function detectPlatform(url: string): PlatformInfo {
  const urlLower = url.toLowerCase();
  
  // YouTube
  if (urlLower.includes('youtube.com') || urlLower.includes('youtu.be')) {
    const videoId = extractYoutubeId(url);
    return { platform: 'youtube', name: 'YouTube', icon: '🎬', videoId };
  }
  
  // RuTube
  if (urlLower.includes('rutube.ru')) {
    const videoId = extractRutubeId(url);
    return { platform: 'rutube', name: 'RuTube', icon: '📺', videoId };
  }
  
  // Дзен
  if (urlLower.includes('dzen.ru') || urlLower.includes('zen.yandex')) {
    return { platform: 'dzen', name: 'Дзен', icon: '🎯', videoId: extractDzenId(url) };
  }
  
  // VK Video
  if (urlLower.includes('vk.com/video') || urlLower.includes('vkvideo.ru')) {
    return { platform: 'vk', name: 'VK Video', icon: '📱', videoId: extractVkId(url) };
  }
  
  // Google Drive
  if (urlLower.includes('drive.google.com')) {
    return { platform: 'google_drive', name: 'Google Drive', icon: '📁', videoId: extractGoogleDriveId(url) };
  }
  
  // Яндекс.Диск
  if (urlLower.includes('disk.yandex') || urlLower.includes('yadi.sk')) {
    return { platform: 'yandex_disk', name: 'Яндекс.Диск', icon: '💾' };
  }
  
  // Прямая ссылка на медиафайл
  if (/\.(mp3|mp4|wav|m4a|webm|ogg|flac)(\?|$)/i.test(url)) {
    return { platform: 'direct', name: 'Прямая ссылка', icon: '🔗' };
  }
  
  return { platform: 'unknown', name: 'Неизвестно', icon: '❓' };
}

// Extractors
function extractYoutubeId(url: string): string | undefined {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return undefined;
}
function extractRutubeId(url: string): string | undefined {
  const match = url.match(/rutube\.ru\/video\/([a-f0-9]{32})/);
  return match ? match[1] : undefined;
}
function extractDzenId(url: string): string | undefined {
  const match = url.match(/dzen\.ru\/video\/watch\/([a-zA-Z0-9]+)/);
  return match ? match[1] : undefined;
}
function extractVkId(url: string): string | undefined {
  const match = url.match(/video(-?\d+_\d+)/);
  return match ? match[1] : undefined;
}
function extractGoogleDriveId(url: string): string | undefined {
  const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : undefined;
}

// --- 4. Main Transcription Functions ---

// YouTube (via public captions)
async function transcribeYoutube(videoId: string): Promise<string> {
  const apis = [
    `https://yt-transcript-api.vercel.app/api/transcript?videoId=${videoId}&lang=ru`,
    `https://yt-transcript-api.vercel.app/api/transcript?videoId=${videoId}&lang=en`,
  ];
  
  for (const apiUrl of apis) {
    try {
      const response = await fetch(apiUrl);
      if (response.ok) {
        const data = await response.json();
        if (data.transcript || data.text || Array.isArray(data)) {
          return formatTranscript(data);
        }
      }
    } catch (e) {
      continue;
    }
  }
  
  throw new Error('Субтитры недоступны для этого видео (или заблокирован доступ).');
}

function formatTranscript(data: any): string {
    if (typeof data === 'string') return data;
    if (Array.isArray(data)) {
      return data.map((item: any) => item.text || item).join(' ');
    }
    if (data.transcript && Array.isArray(data.transcript)) {
      return data.transcript.map((item: any) => item.text).join(' ');
    }
    return JSON.stringify(data);
}

// File Orchestrator
export async function transcribeFile(
  file: File, 
  onProgress: (percent: number, status: string) => void
): Promise<string> {
  onProgress(5, 'Подготовка файла...');
  
  // 1. Extract/Convert Audio
  let audioBlob: Blob;
  if (file.type.startsWith('video/') || file.size > 20 * 1024 * 1024) {
    // If it's video OR a large audio file, we ensure we treat it carefully
    onProgress(10, 'Обработка медиа (может занять время)...');
    audioBlob = await extractAudioFromVideo(file);
  } else {
    audioBlob = file;
  }
  
  onProgress(20, 'Разбивка на сегменты...');
  
  // 2. Chunking
  const chunks = await splitAudioIntoChunks(audioBlob, CONFIG.CHUNK_DURATION_SEC);
  
  onProgress(30, `Транскрибация (0/${chunks.length})...`);
  
  // 3. API Calls
  const results: string[] = [];
  for (let i = 0; i < chunks.length; i++) {
    const text = await transcribeChunk(chunks[i]);
    results.push(text);
    
    const percent = 30 + Math.round((i + 1) / chunks.length * 60);
    onProgress(percent, `Транскрибация (${i + 1}/${chunks.length})...`);
  }
  
  onProgress(95, 'Финализация текста...');
  
  return results.join(' ');
}

// URL Orchestrator
export async function transcribeFromUrl(
  url: string,
  onProgress: (percent: number, status: string) => void
): Promise<string> {
  const platform = detectPlatform(url);
  
  onProgress(10, `Определена платформа: ${platform.name}`);
  
  switch (platform.platform) {
    case 'youtube':
      if (!platform.videoId) throw new Error('Не удалось извлечь ID видео');
      onProgress(30, 'Получение субтитров YouTube...');
      return await transcribeYoutube(platform.videoId);
      
    case 'rutube':
    case 'dzen':
    case 'vk':
      throw new Error(
        `Для ${platform.name} автоматическая транскрибация по ссылке недоступна в демо.\n` +
        `Пожалуйста, скачайте видео и загрузите его через вкладку "Загрузить файл".`
      );
      
    case 'google_drive':
    case 'yandex_disk':
      throw new Error(
        `Для облачного диска нужна авторизация.\n` +
        `Скачайте файл на устройство и загрузите через вкладку "Загрузить файл".`
      );
      
    case 'direct':
      onProgress(20, 'Скачивание файла по ссылке...');
      const response = await fetch(url);
      if (!response.ok) throw new Error('Не удалось скачать файл по ссылке (CORS или ошибка доступа).');
      const blob = await response.blob();
      const file = new File([blob], 'downloaded_media', { type: blob.type });
      
      onProgress(30, 'Файл получен, начинаем обработку...');
      return await transcribeFile(file, (p, s) => {
          // Remap progress 0-100 to 30-100
          onProgress(30 + (p * 0.7), s);
      });
      
    default:
      throw new Error('Неподдерживаемая ссылка. Попробуйте загрузить файл.');
  }
}