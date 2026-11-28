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

  useEffect(() => {
    if (!peerRef.current) return;
    const slice = remoteCandidates.slice(appliedCandidateCountRef.current);
    appliedCandidateCountRef.current = remoteCandidates.length;
    slice.forEach((c) => {
      peerRef.current?.addRemoteCandidate(c).catch(() => {});
    });
  }, [remoteCandidates]);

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
      <div className="tactile-panel fixed bottom-20 right-4 lg:bottom-5 lg:right-5 z-50 flex items-center gap-3 rounded-2xl px-4 py-3 text-[#111827]">
        <div className="grid h-10 w-10 place-items-center rounded-full bg-orange-500 text-xs font-bold text-white guard-ring-active">
          {getInitials(counterpartName)}
        </div>
        <div>
          <div className="text-xs font-bold text-[#111827]">{counterpartName}</div>
          <div className="font-mono text-[11px] font-semibold text-orange-700 tabular-nums">
            {statusText}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMinimized(false)}
          aria-label="Expand video call"
          className="btn-tactile grid h-11 w-11 place-items-center rounded-xl"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onEndCall(call.id, 'ended')}
          aria-label="End video call"
          className="btn-tactile-rose grid h-11 w-11 place-items-center rounded-xl"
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-md"
    >
      <div className="tactile-panel w-full max-w-3xl overflow-hidden rounded-3xl text-[#111827]">
        {/* Call Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 bg-white/80 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <div>
              <h2 className="font-display text-sm font-bold text-[#111827]">
                {counterpartName}
              </h2>
              <p className="font-mono text-[11px] font-semibold text-orange-700 tabular-nums">
                {statusText}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMinimized(true)}
            aria-label="Minimize video call"
            className="btn-tactile grid h-11 w-11 place-items-center rounded-xl"
          >
            <Minimize2 className="h-4 w-4" />
          </button>
        </div>

        {/* Recessed Light-Framed Video Stage */}
        <div className="p-3 bg-slate-50/70">
          <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-inner">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={`h-full w-full object-cover ${hasRemoteVideo ? 'block' : 'hidden'}`}
            />

            {!hasRemoteVideo && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-gradient-to-b from-white to-slate-100">
                <div className="grid h-20 w-20 place-items-center rounded-full bg-orange-50 border border-orange-200 font-display text-2xl font-extrabold text-orange-700 guard-ring-active">
                  {getInitials(counterpartName)}
                </div>
                <div>
                  <div className="font-display text-base font-bold text-[#111827]">
                    {counterpartName}
                  </div>
                  <div className="mt-1 text-xs font-medium text-slate-600">{statusText}</div>
                </div>
              </div>
            )}

            {/* Floating 3D Picture-in-Picture Self-View Frame */}
            <div className="absolute bottom-4 right-4 h-28 w-44 overflow-hidden rounded-2xl border border-white bg-white/95 backdrop-blur-md shadow-[0_16px_32px_rgba(15,23,42,0.18),inset_0_1px_0_rgba(255,255,255,1)]">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className={`h-full w-full object-cover ${camOff ? 'hidden' : 'block'}`}
              />
              {camOff && (
                <div className="flex h-full w-full items-center justify-center bg-slate-100 text-[11px] font-semibold text-slate-600">
                  Camera Off
                </div>
              )}
              <span className="absolute bottom-1.5 left-2 rounded-md border border-slate-200 bg-white/90 px-2 py-0.5 text-[10px] font-bold text-[#111827] shadow-xs">
                You
              </span>
            </div>
          </div>
        </div>

        {mediaWarning && (
          <div className="mx-3 mb-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
            {mediaWarning}
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3 border-t border-slate-200/80 bg-white/85 px-5 py-4">
          <button
            type="button"
            onClick={toggleMic}
            aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold ${
              micMuted ? 'btn-tactile-primary' : 'btn-tactile'
            }`}
          >
            {micMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            <span>{micMuted ? 'Unmute' : 'Mute'}</span>
          </button>

          <button
            type="button"
            onClick={toggleCamera}
            aria-label={camOff ? 'Turn camera on' : 'Turn camera off'}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold ${
              camOff ? 'btn-tactile-primary' : 'btn-tactile'
            }`}
          >
            {camOff ? <VideoOff className="h-4 w-4" /> : <Video className="h-4 w-4" />}
            <span>{camOff ? 'Camera On' : 'Camera Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => onEndCall(call.id, 'ended')}
            aria-label="End call"
            className="btn-tactile-rose inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-semibold"
          >
            <PhoneOff className="h-4 w-4" />
            <span>End Call</span>
          </button>
        </div>
      </div>
    </div>
  );
}
