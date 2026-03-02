'use client';

import { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, Modality } from "@google/genai";
import { 
  Mic, 
  Play, 
  Pause, 
  RotateCcw, 
  Plus, 
  Trash2, 
  Loader2, 
  Volume2, 
  FileText, 
  Headphones,
  ArrowRight,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';

// Initialize Gemini
const genAI = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY as string });

interface Article {
  id: string;
  content: string;
  title?: string;
}

export default function CommuteCast() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [input, setInput] = useState('');
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const addArticle = () => {
    if (!input.trim()) return;
    const newArticle: Article = {
      id: Math.random().toString(36).substring(7),
      content: input.trim(),
    };
    setArticles([...articles, newArticle]);
    setInput('');
  };

  const removeArticle = (id: string) => {
    setArticles(articles.filter(a => a.id !== id));
  };

  const generateSummaryAndAudio = async () => {
    if (articles.length === 0) return;
    
    setIsSummarizing(true);
    setError(null);
    setSummary(null);
    setAudioUrl(null);

    try {
      const combinedText = articles.map(a => a.content).join('\n\n---\n\n');
      
      // 1. Summarize
      const summaryResponse = await genAI.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Summarize the following news articles into a cohesive, conversational briefing suitable for a commute. Focus on the key takeaways. Keep it engaging and informative. 
        
        Articles:
        ${combinedText}`,
        config: {
          systemInstruction: "You are a professional news anchor. Create a concise, engaging audio-style briefing.",
        }
      });

      const summaryText = summaryResponse.text;
      if (!summaryText) throw new Error("Failed to generate summary");
      setSummary(summaryText);
      setIsSummarizing(false);

      // 2. Generate Audio (TTS)
      setIsGeneratingAudio(true);
      const audioResponse = await genAI.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: `Here is your commute briefing: ${summaryText}` }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Zephyr' }, // Zephyr sounds good for news
            },
          },
        },
      });

      const base64Audio = audioResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        const audioBlob = await fetch(`data:audio/wav;base64,${base64Audio}`).then(res => res.blob());
        const url = URL.createObjectURL(audioBlob);
        setAudioUrl(url);
      } else {
        throw new Error("Failed to generate audio");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred during processing.");
    } finally {
      setIsSummarizing(false);
      setIsGeneratingAudio(false);
    }
  };

  const togglePlayback = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = Number(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const reset = () => {
    setArticles([]);
    setSummary(null);
    setAudioUrl(null);
    setError(null);
  };

  return (
    <main className="min-h-screen max-w-4xl mx-auto px-6 py-12">
      {/* Header */}
      <header className="mb-12 text-center">
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center justify-center p-3 bg-stone-900 text-white rounded-2xl mb-4"
        >
          <Headphones className="w-8 h-8" />
        </motion.div>
        <h1 className="text-4xl font-bold tracking-tight text-stone-900 mb-2">CommuteCast</h1>
        <p className="text-stone-500 max-w-md mx-auto">
          Turn your news queue into a personalized audio briefing for your daily drive.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Left Column: Input */}
        <div className="space-y-6">
          <section className="bg-white p-6 rounded-3xl shadow-sm border border-stone-200">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400 mb-4 flex items-center gap-2">
              <Plus className="w-4 h-4" /> Add Articles
            </h2>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Paste article text or key points here..."
              className="w-full h-40 p-4 bg-stone-50 border border-stone-200 rounded-2xl focus:ring-2 focus:ring-stone-900 focus:border-transparent outline-none transition-all resize-none text-sm"
            />
            <button
              onClick={addArticle}
              disabled={!input.trim()}
              className="mt-4 w-full py-3 bg-stone-900 text-white rounded-xl font-medium hover:bg-stone-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              Add to Queue
            </button>
          </section>

          <section className="bg-white p-6 rounded-3xl shadow-sm border border-stone-200">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400 flex items-center gap-2">
                <FileText className="w-4 h-4" /> Your Queue ({articles.length})
              </h2>
              {articles.length > 0 && (
                <button 
                  onClick={reset}
                  className="text-xs text-red-500 hover:text-red-600 font-medium"
                >
                  Clear All
                </button>
              )}
            </div>
            
            <div className="space-y-3 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
              <AnimatePresence mode="popLayout">
                {articles.length === 0 ? (
                  <motion.p 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-sm text-stone-400 italic text-center py-8"
                  >
                    No articles added yet.
                  </motion.p>
                ) : (
                  articles.map((article) => (
                    <motion.div
                      key={article.id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="group flex items-start justify-between p-3 bg-stone-50 rounded-xl border border-stone-100"
                    >
                      <p className="text-sm text-stone-600 line-clamp-2 pr-4">
                        {article.content}
                      </p>
                      <button
                        onClick={() => removeArticle(article.id)}
                        className="p-1 text-stone-300 hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>

            {articles.length > 0 && (
              <button
                onClick={generateSummaryAndAudio}
                disabled={isSummarizing || isGeneratingAudio}
                className="mt-6 w-full py-4 bg-emerald-600 text-white rounded-2xl font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-all shadow-lg shadow-emerald-100 flex items-center justify-center gap-2"
              >
                {isSummarizing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Summarizing...
                  </>
                ) : isGeneratingAudio ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Generating Audio...
                  </>
                ) : (
                  <>
                    <Volume2 className="w-5 h-5" />
                    Generate Briefing
                  </>
                )}
              </button>
            )}
          </section>
        </div>

        {/* Right Column: Output */}
        <div className="space-y-6">
          <AnimatePresence mode="wait">
            {(isSummarizing || isGeneratingAudio || summary || audioUrl || error) ? (
              <motion.div
                key="output"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="bg-white p-8 rounded-3xl shadow-sm border border-stone-200 h-full flex flex-col"
              >
                {error && (
                  <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600 text-sm">
                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                    {error}
                  </div>
                )}

                {audioUrl && (
                  <div className="mb-8 p-6 bg-stone-900 rounded-2xl text-white shadow-xl">
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-white/10 rounded-lg">
                          <Volume2 className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-sm">Your Briefing</h3>
                          <p className="text-xs text-white/50">Ready to play</p>
                        </div>
                      </div>
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    </div>

                    <div className="flex items-center justify-center gap-6 mb-6">
                      <button 
                        onClick={() => {
                          if (audioRef.current) {
                            audioRef.current.currentTime = 0;
                            if (!isPlaying) togglePlayback();
                          }
                        }}
                        className="p-2 hover:bg-white/10 rounded-full transition-colors"
                      >
                        <RotateCcw className="w-6 h-6" />
                      </button>
                      <button
                        onClick={togglePlayback}
                        className="w-16 h-16 bg-white text-stone-900 rounded-full flex items-center justify-center hover:scale-105 transition-transform shadow-lg"
                      >
                        {isPlaying ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}
                      </button>
                      <div className="w-10" /> {/* Spacer */}
                    </div>

                    <div className="space-y-2">
                      <input
                        type="range"
                        min="0"
                        max={duration || 0}
                        value={currentTime}
                        onChange={handleSeek}
                        className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-white hover:bg-white/30 transition-colors"
                      />
                      <div className="flex justify-between text-[10px] font-mono text-white/50 uppercase tracking-widest">
                        <span>{formatTime(currentTime)}</span>
                        <span>{formatTime(duration)}</span>
                      </div>
                    </div>

                    <audio 
                      ref={audioRef} 
                      src={audioUrl} 
                      onTimeUpdate={handleTimeUpdate}
                      onLoadedMetadata={handleLoadedMetadata}
                      onEnded={() => setIsPlaying(false)}
                      className="hidden"
                    />
                  </div>
                )}

                {summary && (
                  <div className="flex-1 overflow-y-auto custom-scrollbar pr-2">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-4">Transcript</h3>
                    <div className="prose prose-stone prose-sm max-w-none">
                      <ReactMarkdown>{summary}</ReactMarkdown>
                    </div>
                  </div>
                )}

                {(isSummarizing || isGeneratingAudio) && !summary && (
                  <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4 py-12">
                    <div className="relative">
                      <Loader2 className="w-12 h-12 text-stone-200 animate-spin" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Mic className="w-5 h-5 text-stone-400" />
                      </div>
                    </div>
                    <div>
                      <h3 className="font-semibold text-stone-900">Crafting your briefing</h3>
                      <p className="text-sm text-stone-400">
                        {isSummarizing ? "Analyzing articles..." : "Synthesizing audio..."}
                      </p>
                    </div>
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="placeholder"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="h-full flex flex-col items-center justify-center text-center p-12 bg-stone-50/50 border-2 border-dashed border-stone-200 rounded-3xl"
              >
                <div className="w-16 h-16 bg-stone-100 rounded-full flex items-center justify-center mb-6">
                  <ArrowRight className="w-8 h-8 text-stone-300" />
                </div>
                <h3 className="text-lg font-semibold text-stone-400">Briefing Preview</h3>
                <p className="text-sm text-stone-400 mt-2 max-w-xs">
                  Add articles to your queue and click &quot;Generate Briefing&quot; to see the magic happen.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e5e5e0;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #d1d1cc;
        }
      `}</style>
    </main>
  );
}
