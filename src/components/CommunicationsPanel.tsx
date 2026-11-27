import {
  Lock,
  Mic,
  Pause,
  Play,
  Send,
  Square,
  Trash2,
  Video,
  CheckCheck,
  Check,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ChatMessage, Officer, UserRole } from '../types/security';
import {
  formatAudioDuration,
  selectSupportedAudioMimeType,
} from '../utils/audioRecorder';
import { getInitials } from '../utils/operations';
import { StatusBadge } from './StatusBadge';

interface CommunicationsPanelProps {
  officer: Officer;
  viewerRole: UserRole;
  messages: ChatMessage[];
  onSendText: (officerId: string, text: string) => void;
  onSendVoice: (
    officerId: string,
    blob: Blob,
    mimeType: string,
    durationSec: number
  ) => Promise<void>;
  onToggleCanCommunicate?: (officerId: string, nextValue: boolean) => void;
  onStartVideoCall?: (officer: Officer) => void;
  onMarkRead?: (officerId: string, role: UserRole) => void;
  autoFocusMic?: boolean;
}

function VoiceMessageBubble({
  audioUrl,
  durationSec = 0,
  isOwn,
}: {
  audioUrl?: string;
  durationSec?: number;
  isOwn: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(durationSec);

  useEffect(() => {
    setTotalDuration(durationSec);
  }, [durationSec]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  };

  const progressPct =
    totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0;

  return (
    <div className="flex items-center gap-2.5 min-w-[200px] sm:min-w-[230px]">
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setTotalDuration(Math.round(d));
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onEnded={() => {
            setPlaying(false);
            setCurrentTime(0);
          }}
        />
      )}
      <button
        type="button"
        onClick={togglePlay}
        disabled={!audioUrl}
        aria-label={playing ? 'Pause voice message' : 'Play voice message'}
        className={`grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors ${
          isOwn
            ? 'bg-white/20 text-white hover:bg-white/30'
            : 'bg-sky-100 text-sky-700 hover:bg-sky-200'
        } disabled:opacity-50`}
      >
        {playing ? (
          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Play className="h-3.5 w-3.5 ml-0.5" aria-hidden="true" />
        )}
      </button>

      <div className="flex-1 min-w-0">
        <div
          className={`h-1.5 w-full overflow-hidden rounded-full ${
            isOwn ? 'bg-white/25' : 'bg-slate-200'
          }`}
        >
          <div
            className={`h-full rounded-full transition-all ${
              isOwn ? 'bg-white' : 'bg-sky-600'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div
          className={`mt-1 flex items-center justify-between font-mono text-[10px] tabular-nums ${
            isOwn ? 'text-sky-100' : 'text-slate-500'
          }`}
        >
          <span>Voice Note</span>
          <span>
            {formatAudioDuration(playing ? currentTime : totalDuration)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function CommunicationsPanel({
  officer,
  viewerRole,
  messages,
  onSendText,
  onSendVoice,
  onToggleCanCommunicate,
  onStartVideoCall,
  onMarkRead,
  autoFocusMic = false,
}: CommunicationsPanelProps) {
  const [draft, setDraft] = useState('');
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioLevels, setAudioLevels] = useState<number[]>([20, 35, 50, 30, 40, 25]);
  const [micError, setMicError] = useState<string | null>(null);
  const [sendingVoice, setSendingVoice] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | undefined>(undefined);
  const analyserRafRef = useRef<number | undefined>(undefined);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const recordSecondsRef = useRef(0);
  const discardOnStopRef = useRef(false);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const micBtnRef = useRef<HTMLButtonElement | null>(null);

  const officerLocked = viewerRole === 'officer' && !officer.canCommunicate;

  useEffect(() => {
    onMarkRead?.(officer.id, viewerRole);
  }, [officer.id, viewerRole, messages.length, onMarkRead]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, officer.id]);

  useEffect(() => {
    if (autoFocusMic && !officerLocked) {
      micBtnRef.current?.focus();
    }
  }, [autoFocusMic, officerLocked]);

  const cleanupRecorderResources = () => {
    window.clearInterval(timerRef.current);
    if (analyserRafRef.current) cancelAnimationFrame(analyserRafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
    }
    audioCtxRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupRecorderResources();
    };
  }, []);

  const handleSubmitText = (e: FormEvent) => {
    e.preventDefault();
    if (officerLocked) return;
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendText(officer.id, trimmed);
    setDraft('');
  };

  const startRecording = async () => {
    if (officerLocked || recording) return;
    setMicError(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicError('Voice recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = selectSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      discardOnStopRef.current = false;
      recordSecondsRef.current = 0;
      setRecordSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const wasDiscarded = discardOnStopRef.current;
        const duration = Math.max(1, recordSecondsRef.current);
        const activeMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: activeMime });
        cleanupRecorderResources();
        setRecording(false);
        setRecordSeconds(0);

        if (!wasDiscarded && blob.size > 0) {
          setSendingVoice(true);
          try {
            await onSendVoice(officer.id, blob, activeMime, duration);
          } finally {
            setSendingVoice(false);
          }
        }
      };

      // Live audio level meter
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 32;
          src.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);

          const tickLevels = () => {
            analyser.getByteFrequencyData(data);
            const bars = [0, 2, 4, 6, 8, 10].map((idx) =>
              Math.max(16, Math.min(100, Math.round(((data[idx] ?? 20) / 255) * 100)))
            );
            setAudioLevels(bars);
            analyserRafRef.current = requestAnimationFrame(tickLevels);
          };
          tickLevels();
        }
      } catch {
        // Fallback static bars if AudioContext blocked
      }

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
      }, 1000);
    } catch {
      setMicError('Microphone permission denied. Allow microphone access to record voice notes.');
      cleanupRecorderResources();
      setRecording(false);
    }
  };

  const stopAndSendRecording = () => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') return;
    discardOnStopRef.current = false;
    mediaRecorderRef.current.stop();
  };

  const cancelRecording = () => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') {
      cleanupRecorderResources();
      setRecording(false);
      return;
    }
    discardOnStopRef.current = true;
    mediaRecorderRef.current.stop();
  };

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 bg-slate-50/70">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-bold text-sky-800">
            {viewerRole === 'admin' ? getInitials(officer.name) : 'AC'}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 truncate">
                {viewerRole === 'admin'
                  ? `Comms · ${officer.name}`
                  : 'Admin Control Dispatch'}
              </h2>
              <StatusBadge
                label={officer.canCommunicate ? 'Comms Enabled' : 'Comms Locked'}
                tone={officer.canCommunicate ? 'ok' : 'warn'}
              />
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              {officer.employeeCode} · {officer.primarySite}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewerRole === 'admin' && onToggleCanCommunicate && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-sky-300">
              <input
                type="checkbox"
                checked={officer.canCommunicate}
                onChange={(e) => onToggleCanCommunicate(officer.id, e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span>Allow Communication (Chat, Voice &amp; Call)</span>
            </label>
          )}
          {viewerRole === 'admin' && onStartVideoCall && (
            <button
              type="button"
              onClick={() => onStartVideoCall(officer)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a1628] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
            >
              <Video className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Video Call</span>
            </button>
          )}
        </div>
      </div>

      {/* Admin notice when locked */}
      {viewerRole === 'admin' && !officer.canCommunicate && (
        <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
          <Lock className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
          <span>
            Officer replies are currently locked. Toggle &ldquo;Allow Communication&rdquo; above to enable two-way chat &amp; voice notes.
          </span>
        </div>
      )}

      {/* Officer locked banner */}
      {officerLocked && (
        <div
          role="alert"
          className="flex items-center gap-2 border-b border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800"
        >
          <Lock className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span>Communication is currently disabled by Admin.</span>
        </div>
      )}

      {/* Message Thread */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4 min-h-[240px] max-h-[360px] bg-slate-50/40">
        {messages.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            No messages yet. Send a dispatch update or voice note below.
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn = msg.senderRole === viewerRole;
            const timeLabel = new Date(msg.createdAt).toLocaleTimeString('en-GB', {
              hour: '2-digit',
              minute: '2-digit',
            });
            const isRead =
              msg.senderRole === 'admin' ? msg.readByOfficer : msg.readByAdmin;

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
              >
                <div className="mb-1 flex items-center gap-1.5 text-[10px] text-slate-500">
                  <span className="font-semibold text-slate-700">{msg.senderName}</span>
                  <span className="font-mono tabular-nums">{timeLabel}</span>
                </div>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isOwn
                      ? 'bg-[#0a1628] text-white rounded-br-xs'
                      : 'border border-slate-200 bg-white text-slate-800 rounded-bl-xs'
                  }`}
                >
                  {msg.type === 'voice' ? (
                    <VoiceMessageBubble
                      audioUrl={msg.audioUrl}
                      durationSec={msg.audioDurationSec}
                      isOwn={isOwn}
                    />
                  ) : (
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                  )}
                </div>
                {isOwn && (
                  <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-slate-400">
                    {isRead ? (
                      <>
                        <CheckCheck className="h-3 w-3 text-sky-600" aria-hidden="true" />
                        <span>Read</span>
                      </>
                    ) : (
                      <>
                        <Check className="h-3 w-3" aria-hidden="true" />
                        <span>Sent</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {/* Microphone Error */}
      {micError && (
        <div
          role="alert"
          className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800"
        >
          {micError}
        </div>
      )}

      {/* Composer / Voice Recorder */}
      <div className="border-t border-slate-200 bg-white p-3">
        {recording ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-600" />
              <span className="font-mono text-xs font-bold text-rose-800 tabular-nums">
                {formatAudioDuration(recordSeconds)}
              </span>
              <div className="flex items-center gap-1 h-5" aria-hidden="true">
                {audioLevels.map((lvl, idx) => (
                  <span
                    key={idx}
                    className="w-1 rounded-full bg-rose-500 transition-all duration-75"
                    style={{ height: `${Math.max(20, lvl)}%` }}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={cancelRecording}
                aria-label="Cancel voice recording"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={stopAndSendRecording}
                aria-label="Send voice note"
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>Send Voice</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitText} className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={officerLocked || sendingVoice}
              placeholder={
                officerLocked
                  ? 'Communication is disabled by Admin'
                  : 'Message officer or send a site update...'
              }
              aria-label="Message input"
              className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            />
            <button
              ref={micBtnRef}
              type="button"
              onClick={startRecording}
              disabled={officerLocked || sendingVoice}
              aria-label="Record voice message"
              title="Record voice note"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="submit"
              disabled={officerLocked || sendingVoice || !draft.trim()}
              aria-label="Send text message"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0a1628] px-3.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Send</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
