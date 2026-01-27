/// <reference lib="dom" />
import React, { useState, useRef, useEffect } from 'react';
import { generateSpeech } from '../services/geminiService';
import { Download, FileText } from 'lucide-react';

const TextToSpeechTool: React.FC = () => {
  const [text, setText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(1); // 0.0 to 1.0
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // Cleanup URL when component unmounts or audioUrl changes
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const handleGenerate = async () => {
    if (!text.trim()) return;

    setIsGenerating(true);
    // Cleanup previous
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setIsPlaying(false);

    try {
      const base64Audio = await generateSpeech(text);
      if (base64Audio) {
        const blob = base64ToBlob(base64Audio, 'audio/mp3'); // Assuming MP3 or generic audio
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
      } else {
        alert("Не удалось сгенерировать аудио.");
      }
    } catch (error) {
      console.error("TTS failed", error);
      alert("Ошибка при генерации речи.");
    } finally {
      setIsGenerating(false);
    }
  };

  const base64ToBlob = (base64: string, type: string) => {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return new Blob([bytes], { type });
  };

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleStop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVol = parseFloat(e.target.value);
    setVolume(newVol);
    if (audioRef.current) {
      audioRef.current.volume = newVol;
    }
  };

  const handleAudioEnded = () => {
    setIsPlaying(false);
  };

  // --- Subtitle Export Logic ---
  const formatTime = (seconds: number, isVtt: boolean) => {
    const date = new Date(0);
    date.setMilliseconds(seconds * 1000);
    const hh = date.getUTCHours().toString().padStart(2, '0');
    const mm = date.getUTCMinutes().toString().padStart(2, '0');
    const ss = date.getUTCSeconds().toString().padStart(2, '0');
    const ms = date.getUTCMilliseconds().toString().padStart(3, '0');
    
    if (isVtt) {
        return `${hh}:${mm}:${ss}.${ms}`;
    } else {
        return `${hh}:${mm}:${ss},${ms}`;
    }
  };

  const downloadSubtitle = (format: 'srt' | 'vtt') => {
    if (!text || !audioRef.current) return;
    
    // Default to a reasonable duration if audio metadata isn't ready, but ideally we wait.
    // If user clicks download before audio is loaded, it might be 0, so fallback to text length approx.
    let duration = audioRef.current.duration;
    if (!duration || isNaN(duration) || duration === Infinity) {
        duration = text.length * 0.1; // fallback approximation
    }

    let content = '';
    const endTime = formatTime(duration, format === 'vtt');
    const startTime = formatTime(0, format === 'vtt');

    if (format === 'vtt') {
        content = `WEBVTT\n\n00:00:00.000 --> ${endTime}\n${text}`;
    } else {
        content = `1\n00:00:00,000 --> ${endTime}\n${text}`;
    }

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `speech_subtitles.${format}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden">
      <div className="p-6 border-b border-slate-800">
        <h2 className="text-lg font-semibold text-white">Синтез речи (Text to Speech)</h2>
        <p className="text-sm text-slate-400">Работает на Gemini 2.5 Flash TTS</p>
      </div>

      <div className="flex-1 p-6 flex flex-col space-y-6 overflow-y-auto">
        <div className="flex-1 min-h-[200px]">
          <label className="block text-sm font-medium text-slate-400 mb-2">Введите текст</label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Напишите что-нибудь интересное для озвучивания..."
            className="w-full h-full bg-slate-950 text-slate-200 border border-slate-700 rounded-xl p-4 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all resize-none"
          />
        </div>

        {/* Audio Player Controls */}
        {audioUrl && (
          <div className="flex flex-col gap-4 animate-fade-in">
             <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex items-center space-x-4">
                <audio 
                    ref={audioRef} 
                    src={audioUrl} 
                    onEnded={handleAudioEnded}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                />
                
                {/* Play/Pause Button */}
                <button 
                    onClick={togglePlay}
                    className="w-10 h-10 flex items-center justify-center bg-blue-600 hover:bg-blue-500 rounded-full text-white transition-colors flex-shrink-0"
                >
                    {isPlaying ? (
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25v13.5m-7.5-13.5v13.5" />
                        </svg>
                    ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 ml-0.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z" />
                        </svg>
                    )}
                </button>

                {/* Stop Button */}
                <button 
                    onClick={handleStop}
                    className="w-10 h-10 flex items-center justify-center bg-slate-800 hover:bg-slate-700 rounded-full text-slate-300 transition-colors flex-shrink-0"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 7.5A2.25 2.25 0 017.5 5.25h9a2.25 2.25 0 012.25 2.25v9a2.25 2.25 0 01-2.25 2.25h-9a2.25 2.25 0 01-2.25-2.25v-9z" />
                    </svg>
                </button>

                {/* Volume Slider */}
                <div className="flex items-center space-x-2 flex-1 max-w-[150px]">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-slate-500">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 9.336a3.375 3.375 0 010 5.328m3.375-8.718a6.75 6.75 0 010 12.12M1.5 9.336a3.375 3.375 0 010 5.328m-3.375-8.718a6.75 6.75 0 010 12.12" /> 
                    </svg>
                    <input 
                        type="range" 
                        min="0" 
                        max="1" 
                        step="0.1" 
                        value={volume}
                        onChange={handleVolumeChange}
                        className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full"
                    />
                </div>
             </div>

             {/* Export Buttons */}
             <div className="flex gap-3 justify-end">
                <button
                    onClick={() => downloadSubtitle('srt')}
                    className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm text-white transition-colors border border-slate-700"
                >
                    <FileText className="w-4 h-4" />
                    Скачать SRT
                </button>
                <button
                    onClick={() => downloadSubtitle('vtt')}
                    className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm text-white transition-colors border border-slate-700"
                >
                    <FileText className="w-4 h-4" />
                    Скачать VTT
                </button>
                <button
                    // Just download the audio
                    onClick={() => {
                        const link = document.createElement('a');
                        link.href = audioUrl;
                        link.download = 'generated_speech.mp3';
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-900/30 hover:bg-blue-900/50 text-blue-300 border border-blue-800 rounded-lg text-sm transition-colors"
                >
                   <Download className="w-4 h-4" />
                   Скачать Аудио
                </button>
             </div>
          </div>
        )}

        <div className="flex items-center justify-between bg-slate-800 p-4 rounded-xl border border-slate-700 mt-auto">
           <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-400">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-medium text-white">Голос: Kore</p>
                <p className="text-xs text-slate-400">Английский (US)</p>
              </div>
           </div>
           
           <button
            onClick={handleGenerate}
            disabled={isGenerating || !text.trim()}
            className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-medium transition-colors disabled:opacity-50 flex items-center space-x-2"
           >
             {isGenerating ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Генерация...</span>
                </>
             ) : (
                 <span>Создать аудио</span>
             )}
           </button>
        </div>
      </div>
    </div>
  );
};

export default TextToSpeechTool;