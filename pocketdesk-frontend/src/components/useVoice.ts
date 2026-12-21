import { useEffect, useRef, useState } from "react";

interface Recognition {
  lang: string;
  start(): void;
  abort(): void;
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
}

type Engine = new () => Recognition;
const browser = window as Window & { SpeechRecognition?: Engine; webkitSpeechRecognition?: Engine };
const Engine = browser.SpeechRecognition || browser.webkitSpeechRecognition;
const synth = window.speechSynthesis;

export function useVoice() {
  const mic = useRef<Recognition | null>(null);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [notice, setNotice] = useState("");

  function stop() {
    const active = mic.current;
    mic.current = null;
    active?.abort();
    if (utterance.current) {
      utterance.current = null;
      synth.cancel();
    }
    setListening(false);
    setSpeaking(false);
    setNotice("");
  }

  useEffect(() => () => {
    const active = mic.current;
    mic.current = null;
    active?.abort();
    if (utterance.current) {
      utterance.current = null;
      synth.cancel();
    }
  }, []);

  function listen(send: (text: string) => void) {
    stop();
    if (!Engine) return;
    try {
      const input = new Engine();
      mic.current = input;
      input.lang = navigator.language;
      input.onresult = event => {
        if (mic.current !== input) return;
        const text = event.results[0]?.[0]?.transcript.trim();
        stop();
        if (text) send(text);
      };
      input.onerror = event => {
        if (mic.current !== input) return;
        stop();
        setNotice(event.error === "not-allowed" ? "Allow microphone access to talk." : "Couldn’t hear you. Try again or type your question.");
      };
      input.onend = () => {
        if (mic.current === input) stop();
      };
      setListening(true);
      input.start();
    } catch {
      stop();
      setNotice("Microphone unavailable. Try typing instead.");
    }
  }

  function speak(text: string) {
    stop();
    if (!synth) return;
    const message = new SpeechSynthesisUtterance(text.replace(/\[S\d+\]|[*#\x60]/g, ""));
    message.lang = navigator.language;
    utterance.current = message;
    message.onend = () => {
      if (utterance.current !== message) return;
      utterance.current = null;
      setSpeaking(false);
    };
    message.onerror = () => {
      if (utterance.current !== message) return;
      utterance.current = null;
      setSpeaking(false);
      setNotice("Audio playback unavailable.");
    };
    setSpeaking(true);
    synth.speak(message);
  }
  return { listen, speak, stop, listening, speaking, notice, canListen: !!Engine, canSpeak: !!synth };
}
