export enum MessageRole {
  USER = 'user',
  MODEL = 'model',
  SYSTEM = 'system'
}

export interface Message {
  id: string;
  role: MessageRole;
  text: string;
  isThinking?: boolean;
  timestamp: number;
}

export enum AppMode {
  CHAT = 'chat',
  TRANSCRIBE = 'transcribe',
  TTS = 'tts'
}

export interface AudioVisualizerProps {
  isRecording: boolean;
}
