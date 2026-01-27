/// <reference lib="dom" />
import React, { useState, useRef, useEffect } from 'react';
import { Message, MessageRole } from '../types';
import { sendChatMessage } from '../services/geminiService';
import { BrainCircuit, Sparkles } from 'lucide-react';

const ChatInterface: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    { id: '1', role: MessageRole.MODEL, text: "Привет! Я TranscribeFlow AI. Чем могу помочь?", timestamp: Date.now() }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isThinkingMode, setIsThinkingMode] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: MessageRole.USER,
      text: inputValue,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setIsLoading(true);

    try {
      // Prepare history for API
      const history = messages.map(m => ({
        role: m.role === MessageRole.USER ? 'user' : 'model',
        parts: [{ text: m.text }]
      }));

      const response = await sendChatMessage(history, userMsg.text, isThinkingMode);
      
      const botMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: MessageRole.MODEL,
        text: response.text || "Не удалось сгенерировать ответ.",
        timestamp: Date.now()
      };

      setMessages(prev => [...prev, botMsg]);
    } catch (error) {
      console.error(error);
      const errorMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: MessageRole.SYSTEM,
        text: "Ошибка при генерации ответа. Пожалуйста, попробуйте снова.",
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className={`flex flex-col h-full bg-slate-900 rounded-2xl border shadow-xl overflow-hidden transition-colors duration-500 ${isThinkingMode ? 'border-indigo-500/30' : 'border-slate-800'}`}>
      {/* Header */}
      <div className="p-4 border-b border-slate-800 bg-slate-900/50 flex justify-between items-center backdrop-blur-sm sticky top-0 z-10">
        <div className="flex items-center gap-2">
            <div className={`p-2 rounded-lg ${isThinkingMode ? 'bg-indigo-500/20 text-indigo-400' : 'bg-blue-500/20 text-blue-400'}`}>
                {isThinkingMode ? <BrainCircuit className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
            </div>
            <div>
                <h2 className="text-lg font-semibold text-white">AI Ассистент</h2>
                <p className="text-xs text-slate-400 transition-all">
                    {isThinkingMode ? 'Gemini 3 Pro (Thinking Mode)' : 'Gemini 3 Flash'}
                </p>
            </div>
        </div>
        
        {/* Thinking Mode Toggle */}
        <div 
            onClick={() => setIsThinkingMode(!isThinkingMode)}
            className={`cursor-pointer flex items-center space-x-2 p-1.5 rounded-lg border transition-all duration-300 ${
                isThinkingMode 
                ? 'bg-indigo-900/30 border-indigo-500/50 hover:bg-indigo-900/50' 
                : 'bg-slate-800 border-slate-700 hover:bg-slate-700'
            }`}
        >
          <span className={`text-xs font-medium select-none ${isThinkingMode ? 'text-indigo-300' : 'text-slate-400'}`}>
            Режим размышления
          </span>
          <div className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
              isThinkingMode ? 'bg-indigo-500' : 'bg-slate-600'
            }`}
          >
            <span
              className={`${
                isThinkingMode ? 'translate-x-5' : 'translate-x-1'
              } inline-block h-3 w-3 transform rounded-full bg-white transition-transform`}
            />
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === MessageRole.USER ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap shadow-sm ${
                msg.role === MessageRole.USER
                  ? 'bg-blue-600 text-white rounded-br-none'
                  : msg.role === MessageRole.SYSTEM
                  ? 'bg-red-900/50 text-red-200 border border-red-800'
                  : 'bg-slate-800 text-slate-200 rounded-bl-none border border-slate-700'
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}
        {isLoading && (
            <div className="flex justify-start animate-fade-in">
                <div className={`rounded-2xl rounded-bl-none px-4 py-3 border flex items-center space-x-3 ${
                    isThinkingMode 
                    ? 'bg-indigo-900/20 border-indigo-500/30 text-indigo-300' 
                    : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}>
                    {isThinkingMode && (
                        <div className="flex items-center gap-2 border-r border-indigo-500/30 pr-3 mr-1">
                            <BrainCircuit className="w-4 h-4 animate-pulse" />
                            <span className="text-xs font-mono font-medium">THINKING (32k)</span>
                        </div>
                    )}
                    <div className="flex space-x-1.5 py-1">
                        <div className="w-1.5 h-1.5 bg-current rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                        <div className="w-1.5 h-1.5 bg-current rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                        <div className="w-1.5 h-1.5 bg-current rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                    </div>
                </div>
            </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 bg-slate-900 border-t border-slate-800">
        <div className="relative flex items-center">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isThinkingMode ? "Задайте сложный вопрос для глубокого анализа..." : "Введите сообщение..."}
            disabled={isLoading}
            className={`w-full bg-slate-950 text-slate-200 border rounded-xl py-3.5 pl-4 pr-12 focus:outline-none focus:ring-1 transition-all placeholder:text-slate-500 disabled:opacity-50 ${
                isThinkingMode 
                ? 'border-indigo-500/30 focus:border-indigo-500 focus:ring-indigo-500/50' 
                : 'border-slate-700 focus:border-blue-500 focus:ring-blue-500'
            }`}
          />
          <button
            onClick={handleSendMessage}
            disabled={isLoading || !inputValue.trim()}
            className={`absolute right-2 p-2 rounded-lg text-white disabled:opacity-50 transition-colors ${
                isThinkingMode 
                ? 'bg-indigo-600 hover:bg-indigo-500' 
                : 'bg-blue-600 hover:bg-blue-500'
            }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
            </svg>
          </button>
        </div>
        <div className="text-center mt-2 flex justify-center items-center gap-2">
            <p className="text-[10px] text-slate-500">
                {isThinkingMode 
                    ? 'Режим размышления может занимать больше времени для ответа.' 
                    : 'Gemini может ошибаться. Проверяйте важную информацию.'}
            </p>
        </div>
      </div>
    </div>
  );
};

export default ChatInterface;