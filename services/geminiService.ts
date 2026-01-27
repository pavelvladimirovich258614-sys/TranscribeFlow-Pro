/// <reference lib="dom" />
import { GoogleGenAI, GenerateContentResponse, Modality } from "@google/genai";

// Lazy initialization to prevent runtime crash if process is undefined at module load time
let aiInstance: GoogleGenAI | null = null;

const getAiClient = (): GoogleGenAI => {
  if (!aiInstance) {
    // Safety check for process.env
    const apiKey = (typeof process !== 'undefined' && process.env && process.env.API_KEY) 
      ? process.env.API_KEY 
      : 'mock-key-for-preview'; // Fallback to prevent crash, though API calls will fail if not real
      
    aiInstance = new GoogleGenAI({ apiKey });
  }
  return aiInstance;
};

// --- Helper for Audio Decoding ---
export const decodeAudioData = async (
  base64String: string,
  audioContext: AudioContext
): Promise<AudioBuffer> => {
  const binaryString = atob(base64String);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return await audioContext.decodeAudioData(bytes.buffer);
};

// --- Chat Service ---
export const sendChatMessage = async (
  history: { role: string; parts: { text: string }[] }[],
  newMessage: string,
  useThinking: boolean
): Promise<GenerateContentResponse> => {
  const ai = getAiClient();
  const model = useThinking ? 'gemini-3-pro-preview' : 'gemini-3-flash-preview';

  const config: any = {};
  
  if (useThinking) {
    config.thinkingConfig = { thinkingBudget: 32768 };
  }

  const contents = [
    ...history,
    { role: 'user', parts: [{ text: newMessage }] }
  ];

  return await ai.models.generateContent({
    model,
    contents,
    config
  });
};

// --- Transcription Service ---
export const transcribeAudio = async (
  base64Audio: string, 
  mimeType: string,
  settings?: { enableTimestamps?: boolean; enableDiarization?: boolean; maxSpeakers?: number; language?: string }
): Promise<string> => {
  const ai = getAiClient();
  const model = 'gemini-3-flash-preview';

  let promptText = "Transcribe this audio exactly as spoken. Ignore background noise.";
  
  if (settings) {
    if (settings.language && settings.language !== 'auto') {
      promptText += ` The audio is primarily in ${settings.language === 'ru' ? 'Russian' : 'English'}.`;
    }
    if (settings.enableTimestamps) {
      promptText += " Include timestamps at the beginning of each segment in the format [MM:SS].";
    }
    if (settings.enableDiarization) {
      promptText += " Identify different speakers (e.g., Speaker 1, Speaker 2).";
    }
  }

  const response = await ai.models.generateContent({
    model,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: mimeType,
            data: base64Audio
          }
        },
        {
          text: promptText
        }
      ]
    }
  });

  return response.text || "No transcription generated.";
};

// --- Text to Speech Service ---
export const generateSpeech = async (text: string): Promise<string | null> => {
  const ai = getAiClient();
  const model = 'gemini-2.5-flash-preview-tts';

  try {
    const response = await ai.models.generateContent({
      model,
      contents: { parts: [{ text }] },
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return audioData || null;
  } catch (error) {
    console.error("TTS Error:", error);
    throw error;
  }
};