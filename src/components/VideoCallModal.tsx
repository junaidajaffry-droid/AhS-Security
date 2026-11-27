import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  PhoneOff,
  Video,
  VideoOff,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { IceCandidatePayload, UserRole, VideoCallSession } from '../types/security';
import { formatAudioDuration } from '../utils/audioRecorder';
import { getInitials } from '../utils/operations';
import { acquireCallMedia, VideoCallPeerManager } from '../utils/webrtc';

interface VideoCallModalProps {
  call: VideoCallSession;
  viewerRole: UserRole;
  remoteCandidates: IceCandidatePayload[];
  onPublishOffer: (callId: string, offerSdp: string) => void;
  onPublishAnswer: (callId: string, answerSdp: string) => void;
  onPublishCandidate: (
    callId: string,
    role: UserRole,
    candidate: RTCIceCandidateInit
  ) => void;
  onEndCall: (callId: string, finalStatus: 'ended' | 'declined') => void;
}

export function VideoCallModal({
  call,
  viewerRole,
  remoteCandidates,
  onPublishOffer,
  onPublishAnswer,
  onPublishCandidate,
  onEndCall,
}: VideoCallModalProps) {
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [mediaWarning, setMediaWarning] = useState<string | null>(null);
  const [peerState, setPeerState] = useState<RTCPeerConnectionState>('new');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerRef = useRef<VideoCallPeerManager | null>(null);
  const appliedCandidateCountRef = useRef(0);
  const offerSentRef = useRef(false);
  const answerSentRef = useRef(false);
  const appliedAnswerRef = useRef(false);

  const counterpartName = viewerRole === 'admin' ? call.officerName : call.adminName;

  useEffect(() => {
    let cancelled = false;

    const setupPeer = async () => {
      const media = await acquireCallMedia();
      if (cancelled) {
        media.stream?.getTracks().forEach((t) => t.stop());
        return;
      }

      if (media.warning) setMediaWarning(media.warning);
      localStreamRef.current = media.stream;
      if (!media.hasVideo) setCamOff(true);

      if (localVideoRef.current && media.stream) {
        localVideoRef.current.srcObject = media.stream;
      }

      const manager = new VideoCallPeerManager(
        (remoteStream) => {
          if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = remoteStream;
          }
          setHasRemoteVideo(remoteStream.getVideoTracks().length > 0);
        },
        (cand) => {
          onPublishCandidate(call.id, viewerRole, cand);
        },
        (state) => {
          setPeerState(state);
        }
      );

      manager.attachLocalStream(media.stream);
      peerRef.current = manager;

      if (viewerRole === 'admin' && !offerSentRef.current) {
        offerSentRef.current = true;
        const offerSdp = await manager.createOfferSdp();
        onPublishOffer(call.id, offerSdp);
      } else if (
        viewerRole === 'officer' &&
        call.offerSdp &&
        !answerSentRef.current
      ) {
        answerSentRef.current = true;
        const answerSdp = await manager.acceptOfferAndCreateAnswerSdp(call.offerSdp);
        onPublishAnswer(call.id, answerSdp);
      }
    };

    setupPeer();

    return () => {
      cancelled = true;
      peerRef.current?.close();
      peerRef.current = null;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    };
  }, [call.id]);

  // Officer applies incoming offer if it arrives after mount
  useEffect(() => {
    if (
      viewerRole === 'officer' &&
      call.offerSdp &&
      peerRef.current &&
      !answerSentRef.current
    ) {
      answerSentRef.current = true;
      peerRef.current
        .acceptOfferAndCreateAnswerSdp(call.offerSdp)
        .then((answerSdp) => onPublishAnswer(call.id, answerSdp))
        .catch(() => {});
    }
  }, [call.id, call.offerSdp, onPublishAnswer, viewerRole]);

  // Admin applies incoming answer
  useEffect(() => {
    if (
      viewerRole === 'admin' &&
      call.answerSdp &&
      peerRef.current &&
      !appliedAnswerRef.current
    ) {
      appliedAnswerRef.current = true;
      peerRef.current.applyAnswerSdp(call.answerSdp).catch(() => {});
    }
  }, [call.answerSdp, viewerRole]);

  // Apply remote ICE candidates incrementally
  useEffect(() => {
    if (!peerRef.current) return;
    const slice = remoteCandidates.slice(appliedCandidateCountRef.current);
    appliedCandidateCountRef.current = remoteCandidates.length;
    slice.forEach((c) => {
      peerRef.current?.addRemoteCandidate(c).catch(() => {});
    });
  }, [remoteCandidates]);

  // Call timer while active
  useEffect(() => {
    if (call.status !== 'connected' && peerState !== 'connected') return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [call.status, peerState]);

  const toggleMic = () => {
    const next = !micMuted;
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setMicMuted(next);
  };

  const toggleCamera = () => {
    const next = !camOff;
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
    setCamOff(next);
  };

  const statusText =
    peerState === 'connected' || call.status === 'connected'
      ? `In Call · ${formatAudioDuration(elapsedSec)}`
      : call.status === 'ringing'
        ? 'Ringing…'
        : 'Connecting…';

  if (minimized) {
    return (
      <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-2xl border border-slate-700 bg-[#0a1628] px-4 py-3 text-white shadow-2xl">
        <div className="grid h-9 w-9 place-items-center rounded-full bg-sky-600 text-xs font-bold">
          {getInitials(counterpartName)}
        </div>
        <div>
          <div className="text-xs font-bold">{counterpartName}</div>
          <div className="font-mono text-[11px] text-sky-300 tabular-nums">{statusText}</div>
        </div>
        <button
          type="button"
          onClick={() => setMinimized(false)}
          aria-label="Expand video call"
          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onEndCall(call.id, 'ended')}
          aria-label="End video call"
          className="rounded-lg bg-rose-600 p-1.5 text-white hover:bg-rose-700"
        >
          <PhoneOff className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Video call with ${counterpartName}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-800 bg-[#0a1628] text-white shadow-2xl">
        {/* Call Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <div>
              <h2 className="font-display text-sm font-bold">{counterpartName}</h2>
              <p className="font-mono text-[11px] text-sky-300 tabular-nums">{statusText}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMinimized(true)}
            aria-label="Minimize video call"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <Minimize2 className="h-4 w-4" />
          </button>
        </div>

        {/* Video Stage */}
        <div className="relative aspect-video w-full bg-slate-900">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className={`h-full w-full object-cover ${hasRemoteVideo ? 'block' : 'hidden'}`}
          />

          {!hasRemoteVideo && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="grid h-20 w-20 place-items-center rounded-full bg-sky-600/20 border border-sky-400/40 font-display text-2xl font-extrabold text-sky-200">
                {getInitials(counterpartName)}
              </div>
              <div>
                <div className="text-base font-semibold">{counterpartName}</div>
                <div className="mt-1 text-xs text-slate-400">{statusText}</div>
              </div>
            </div>
          )}

          {/* Local Picture-in-Picture */}
          <div className="absolute bottom-4 right-4 h-28 w-44 overflow-hidden rounded-xl border border-slate-700 bg-slate-800 shadow-lg">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className={`h-full w-full object-cover ${camOff ? 'hidden' : 'block'}`}
            />
            {camOff && (
              <div className="flex h-full w-full items-center justify-center text-[11px] text-slate-400">
                Camera Off
              </div>
            )}
            <span className="absolute bottom-1.5 left-2 rounded bg-slate-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              You
            </span>
          </div>
        </div>

        {mediaWarning && (
          <div className="border-t border-amber-500/30 bg-amber-500/10 px-5 py-2 text-xs text-amber-200">
            {mediaWarning}
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center justify-center gap-3 border-t border-slate-800 px-5 py-4">
          <button
            type="button"
            onClick={toggleMic}
            aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors ${
              micMuted
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'bg-slate-800 text-white hover:bg-slate-700'
            }`}
          >
            {micMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            <span>{micMuted ? 'Unmute' : 'Mute'}</span>
          </button>

          <button
            type="button"
            onClick={toggleCamera}
            aria-label={camOff ? 'Turn camera on' : 'Turn camera off'}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors ${
              camOff
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'bg-slate-800 text-white hover:bg-slate-700'
            }`}
          >
            {camOff ? <VideoOff className="h-4 w-4" /> : <Video className="h-4 w-4" />}
            <span>{camOff ? 'Camera On' : 'Camera Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => onEndCall(call.id, 'ended')}
            aria-label="End call"
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-rose-700 transition-colors"
          >
            <PhoneOff className="h-4 w-4" />
            <span>End Call</span>
          </button>
        </div>
      </div>
    </div>
  );
}
