import { useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { useApp } from '../context/AppContext';

interface QuickVoiceButtonProps {
  onTranscript: (text: string) => void;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function QuickVoiceButton({ onTranscript }: QuickVoiceButtonProps) {
  const { pushToast } = useApp();
  const [listening, setListening] = useState(false);

  const handleClick = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      pushToast({ message: 'Voice input is not supported in this browser.', tone: 'amber' });
      return;
    }
    try {
      const rec = new SR();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setListening(true);
      rec.onresult = (e) => {
        const text = e.results?.[0]?.[0]?.transcript ?? '';
        if (text) onTranscript(text);
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      title={listening ? 'Listening...' : 'Speak your day'}
      aria-label="Voice input"
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
        listening
          ? 'bg-[#e8b86d]/25 text-[#e8b86d] ring-1 ring-[#e8b86d]/60 animate-pulse'
          : 'text-[#a3a097] hover:bg-white/[0.08] hover:text-[#f3f1ec]'
      }`}
    >
      {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
    </button>
  );
}
