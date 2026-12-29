import React, { useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Mic, Square, Loader2, X } from 'lucide-react';

const MAX_SECONDS = 60;
const MIN_BYTES = 800;

// Records a voice note in the browser, uploads it privately, and hands the
// stored file URI to the chat so it can be sent as a message.
export default function VoiceRecorder({ onRecorded }) {
  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  const stop = () => {
    clearInterval(timerRef.current);
    setRecording(false);
    try { recorderRef.current?.stop(); } catch (e) { /* already stopped */ }
  };

  useEffect(() => {
    if (recording && seconds >= MAX_SECONDS) stop();
  }, [recording, seconds]);

  useEffect(() => () => {
    clearInterval(timerRef.current);
    try { recorderRef.current?.stop(); } catch (e) { /* ignore */ }
  }, []);

  const start = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === 'undefined') {
      setError('This device cannot record audio. Try opening Grab Talent in Chrome or Safari.');
      return;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      setError(
        e?.name === 'NotFoundError' || e?.name === 'DevicesNotFoundError'
          ? 'No microphone was found on this device.'
          : 'Microphone access is blocked. Allow the microphone for this site, then try again.'
      );
      return;
    }

    const preferred = ['audio/webm', 'audio/mp4', 'audio/ogg']
      .find(t => window.MediaRecorder.isTypeSupported?.(t));

    let recorder;
    try {
      recorder = preferred ? new MediaRecorder(stream, { mimeType: preferred }) : new MediaRecorder(stream);
    } catch (e) {
      // Some browsers reject the named format — record in the default one.
      try {
        recorder = new MediaRecorder(stream);
      } catch (err) {
        stream.getTracks().forEach(track => track.stop());
        setError('This device cannot record audio. Try a different browser.');
        return;
      }
    }

    chunksRef.current = [];
    recorder.ondataavailable = (e) => { if (e.data?.size > 0) chunksRef.current.push(e.data); };
    recorder.onerror = () => {
      stream.getTracks().forEach(track => track.stop());
      clearInterval(timerRef.current);
      setRecording(false);
      setError('Recording stopped unexpectedly. Please try again.');
    };
    recorder.onstop = async () => {
      stream.getTracks().forEach(track => track.stop());
      // Keep the file type simple ("audio/webm", not "audio/webm;codecs=opus")
      const type = (recorder.mimeType || 'audio/webm').split(';')[0].trim();
      const blob = new Blob(chunksRef.current, { type });
      if (blob.size < MIN_BYTES) {
        setError('That recording was too short. Hold the mic and speak for a moment.');
        return;
      }
      setUploading(true);
      try {
        const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
        const file = new File([blob], `voice-${Date.now()}.${ext}`, { type });
        const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
        if (!file_uri) throw new Error('The voice note could not be uploaded.');
        await onRecorded(file_uri);
      } catch (e) {
        setError(e?.data?.error || e?.message || 'Could not send the voice note. Please try again.');
      } finally {
        setUploading(false);
      }
    };

    try {
      recorder.start(1000);
    } catch (e) {
      stream.getTracks().forEach(track => track.stop());
      setError('Recording could not start. Please try again.');
      return;
    }
    recorderRef.current = recorder;
    setSeconds(0);
    setRecording(true);
    timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000);
  };

  const button = uploading ? (
    <div className="w-10 h-10 flex items-center justify-center shrink-0" title="Sending voice note">
      <Loader2 className="w-5 h-5 animate-spin text-purple-400" />
    </div>
  ) : recording ? (
    <button
      onClick={stop}
      className="h-10 px-3 rounded-full bg-red-600 text-white flex items-center gap-2 shrink-0"
      title="Stop and send"
    >
      <Square className="w-4 h-4" />
      <span className="text-xs font-semibold tabular-nums">{seconds}s</span>
    </button>
  ) : (
    <button
      onClick={start}
      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${error ? 'text-amber-400' : 'text-zinc-300 hover:text-white'} hover:bg-zinc-800 transition-colors`}
      title={error || 'Record a voice note'}
      aria-label="Record a voice note"
    >
      <Mic className="w-5 h-5" />
    </button>
  );

  return (
    <div className="relative shrink-0">
      {button}
      {error && (
        <div className="absolute bottom-12 left-0 z-20 w-64 rounded-xl border border-amber-700/50 bg-amber-950 p-3 shadow-xl flex items-start gap-2">
          <p className="text-xs leading-relaxed text-amber-100 flex-1">{error}</p>
          <button onClick={() => setError('')} aria-label="Dismiss" className="text-amber-300 shrink-0">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}