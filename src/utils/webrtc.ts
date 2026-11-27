import type { IceCandidatePayload } from '../types/security';

export const WEBRTC_ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
];

export interface LocalMediaResult {
  stream: MediaStream | null;
  hasVideo: boolean;
  hasAudio: boolean;
  warning?: string;
}

export async function acquireCallMedia(): Promise<LocalMediaResult> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      stream: null,
      hasVideo: false,
      hasAudio: false,
      warning: 'Camera and microphone APIs are unavailable in this browser context.',
    };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    return { stream, hasVideo: true, hasAudio: true };
  } catch {
    try {
      const audioOnly = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
      return {
        stream: audioOnly,
        hasVideo: false,
        hasAudio: true,
        warning: 'Camera unavailable or denied; connected with microphone audio only.',
      };
    } catch {
      return {
        stream: null,
        hasVideo: false,
        hasAudio: false,
        warning: 'Camera and microphone access denied or unavailable; call running in receive-only mode.',
      };
    }
  }
}

export class VideoCallPeerManager {
  readonly pc: RTCPeerConnection;
  private remoteStream: MediaStream;
  private queuedCandidates: RTCIceCandidateInit[] = [];
  private remoteDescriptionReady = false;

  constructor(
    private readonly onRemoteStream: (stream: MediaStream) => void,
    private readonly onLocalCandidate: (candidate: RTCIceCandidateInit) => void,
    private readonly onConnectionStateChange: (state: RTCPeerConnectionState) => void
  ) {
    this.pc = new RTCPeerConnection({ iceServers: WEBRTC_ICE_SERVERS });
    this.remoteStream = new MediaStream();

    this.pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((track) => {
        if (!this.remoteStream.getTracks().some((t) => t.id === track.id)) {
          this.remoteStream.addTrack(track);
        }
      });
      if (event.streams.length === 0 && event.track) {
        this.remoteStream.addTrack(event.track);
      }
      this.onRemoteStream(this.remoteStream);
    };

    this.pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.onLocalCandidate(event.candidate.toJSON());
      }
    };

    this.pc.onconnectionstatechange = () => {
      this.onConnectionStateChange(this.pc.connectionState);
    };
  }

  attachLocalStream(stream: MediaStream | null): void {
    if (!stream) return;
    stream.getTracks().forEach((track) => {
      this.pc.addTrack(track, stream);
    });
  }

  async createOfferSdp(): Promise<string> {
    if (this.pc.getSenders().length === 0) {
      this.pc.addTransceiver('video', { direction: 'recvonly' });
      this.pc.addTransceiver('audio', { direction: 'recvonly' });
    }
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    return JSON.stringify(offer);
  }

  async acceptOfferAndCreateAnswerSdp(offerSdpJson: string): Promise<string> {
    const offer = JSON.parse(offerSdpJson) as RTCSessionDescriptionInit;
    await this.pc.setRemoteDescription(new RTCSessionDescription(offer));
    this.remoteDescriptionReady = true;
    await this.flushQueuedCandidates();

    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    return JSON.stringify(answer);
  }

  async applyAnswerSdp(answerSdpJson: string): Promise<void> {
    if (this.pc.signalingState === 'stable') return;
    const answer = JSON.parse(answerSdpJson) as RTCSessionDescriptionInit;
    await this.pc.setRemoteDescription(new RTCSessionDescription(answer));
    this.remoteDescriptionReady = true;
    await this.flushQueuedCandidates();
  }

  async addRemoteCandidate(payload: Pick<IceCandidatePayload, 'candidate' | 'sdpMid' | 'sdpMLineIndex'>): Promise<void> {
    const init: RTCIceCandidateInit = {
      candidate: payload.candidate,
      sdpMid: payload.sdpMid ?? undefined,
      sdpMLineIndex: payload.sdpMLineIndex ?? undefined,
    };

    if (!this.remoteDescriptionReady) {
      this.queuedCandidates.push(init);
      return;
    }

    try {
      await this.pc.addIceCandidate(new RTCIceCandidate(init));
    } catch {
      // Ignore duplicate or late ICE candidates
    }
  }

  private async flushQueuedCandidates(): Promise<void> {
    const pending = [...this.queuedCandidates];
    this.queuedCandidates = [];
    for (const cand of pending) {
      try {
        await this.pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // Ignore stale candidate
      }
    }
  }

  close(): void {
    this.pc.ontrack = null;
    this.pc.onicecandidate = null;
    this.pc.onconnectionstatechange = null;
    this.pc.getSenders().forEach((sender) => {
      try {
        sender.track?.stop();
      } catch {
        // ignore
      }
    });
    this.pc.close();
  }
}
