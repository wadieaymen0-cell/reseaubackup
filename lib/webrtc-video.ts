import { RealtimeChannel } from '@supabase/supabase-js';

export interface MediaStreamConfig {
  audio: boolean;
  video: boolean | MediaTrackConstraints;
}

export interface PeerConnection {
  peerId: string;
  connection: RTCPeerConnection;
  stream?: MediaStream;
}

export interface SignalingMessage {
  type: 'offer' | 'answer' | 'ice-candidate' | 'join' | 'leave';
  from: string;
  to?: string;
  data?: any;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

export class VideoRoomManager {
  private localStream: MediaStream | null = null;
  private screenStream: MediaStream | null = null;
  private peers: Map<string, PeerConnection> = new Map();
  private channel: RealtimeChannel | null = null;
  private myPeerId: string;
  private onRemoteStream?: (peerId: string, stream: MediaStream) => void;
  private onPeerLeft?: (peerId: string) => void;
  private onError?: (error: Error) => void;

  constructor(
    peerId: string,
    callbacks: {
      onRemoteStream?: (peerId: string, stream: MediaStream) => void;
      onPeerLeft?: (peerId: string) => void;
      onError?: (error: Error) => void;
    }
  ) {
    this.myPeerId = peerId;
    this.onRemoteStream = callbacks.onRemoteStream;
    this.onPeerLeft = callbacks.onPeerLeft;
    this.onError = callbacks.onError;
  }

  async getLocalStream(config: MediaStreamConfig = { audio: true, video: true }): Promise<MediaStream> {
    try {
      const constraints: MediaStreamConstraints = {
        audio: config.audio
          ? {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            }
          : false,
        video: config.video
          ? typeof config.video === 'boolean'
            ? {
                width: { ideal: 1280 },
                height: { ideal: 720 },
                frameRate: { ideal: 30 },
              }
            : config.video
          : false,
      };

      this.localStream = await navigator.mediaDevices.getUserMedia(constraints);

      console.log('[VideoRoomManager] Local stream created:', {
        streamId: this.localStream.id,
        videoTracks: this.localStream.getVideoTracks().map(t => ({
          id: t.id,
          label: t.label,
          enabled: t.enabled,
          readyState: t.readyState,
          muted: t.muted,
          settings: t.getSettings(),
        })),
        audioTracks: this.localStream.getAudioTracks().map(t => ({
          id: t.id,
          label: t.label,
          enabled: t.enabled,
          readyState: t.readyState,
          muted: t.muted,
        })),
      });

      return this.localStream;
    } catch (error) {
      this.onError?.(error as Error);
      throw error;
    }
  }

  async startScreenShare(): Promise<MediaStream> {
    try {
      this.screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30 },
        },
        audio: false,
      });

      this.screenStream.getVideoTracks()[0].onended = () => {
        this.stopScreenShare();
      };

      return this.screenStream;
    } catch (error) {
      this.onError?.(error as Error);
      throw error;
    }
  }

  stopScreenShare() {
    if (this.screenStream) {
      this.screenStream.getTracks().forEach((track) => track.stop());
      this.screenStream = null;
    }
  }

  toggleAudio(enabled: boolean) {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((track) => {
        track.enabled = enabled;
      });
    }
  }

  toggleVideo(enabled: boolean) {
    if (this.localStream) {
      this.localStream.getVideoTracks().forEach((track) => {
        track.enabled = enabled;
      });
    }
  }

  async createPeerConnection(remotePeerId: string): Promise<RTCPeerConnection> {
    const pc = new RTCPeerConnection(ICE_SERVERS);

    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => {
        pc.addTrack(track, this.localStream!);
      });
    }

    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        this.onRemoteStream?.(remotePeerId, event.streams[0]);
        const peerConn = this.peers.get(remotePeerId);
        if (peerConn) {
          peerConn.stream = event.streams[0];
        }
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && this.channel) {
        this.channel.send({
          type: 'broadcast',
          event: 'ice-candidate',
          payload: {
            from: this.myPeerId,
            to: remotePeerId,
            candidate: event.candidate,
          },
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.removePeer(remotePeerId);
      }
    };

    this.peers.set(remotePeerId, { peerId: remotePeerId, connection: pc });
    return pc;
  }

  async createOffer(remotePeerId: string): Promise<void> {
    try {
      const pc = await this.createPeerConnection(remotePeerId);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      if (this.channel) {
        this.channel.send({
          type: 'broadcast',
          event: 'offer',
          payload: {
            from: this.myPeerId,
            to: remotePeerId,
            offer: pc.localDescription,
          },
        });
      }
    } catch (error) {
      this.onError?.(error as Error);
    }
  }

  async handleOffer(remotePeerId: string, offer: RTCSessionDescriptionInit): Promise<void> {
    try {
      const pc = await this.createPeerConnection(remotePeerId);
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      if (this.channel) {
        this.channel.send({
          type: 'broadcast',
          event: 'answer',
          payload: {
            from: this.myPeerId,
            to: remotePeerId,
            answer: pc.localDescription,
          },
        });
      }
    } catch (error) {
      this.onError?.(error as Error);
    }
  }

  async handleAnswer(remotePeerId: string, answer: RTCSessionDescriptionInit): Promise<void> {
    try {
      const peerConn = this.peers.get(remotePeerId);
      if (peerConn) {
        await peerConn.connection.setRemoteDescription(new RTCSessionDescription(answer));
      }
    } catch (error) {
      this.onError?.(error as Error);
    }
  }

  async handleIceCandidate(remotePeerId: string, candidate: RTCIceCandidateInit): Promise<void> {
    try {
      const peerConn = this.peers.get(remotePeerId);
      if (peerConn && peerConn.connection.remoteDescription) {
        await peerConn.connection.addIceCandidate(new RTCIceCandidate(candidate));
      }
    } catch (error) {
      this.onError?.(error as Error);
    }
  }

  removePeer(peerId: string) {
    const peerConn = this.peers.get(peerId);
    if (peerConn) {
      peerConn.connection.close();
      this.peers.delete(peerId);
      this.onPeerLeft?.(peerId);
    }
  }

  setSignalingChannel(channel: RealtimeChannel) {
    this.channel = channel;
  }

  getCurrentLocalStream(): MediaStream | null {
    return this.localStream;
  }

  getCurrentScreenStream(): MediaStream | null {
    return this.screenStream;
  }

  getPeers(): Map<string, PeerConnection> {
    return this.peers;
  }

  cleanup() {
    this.peers.forEach((peer) => {
      peer.connection.close();
    });
    this.peers.clear();

    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => track.stop());
      this.localStream = null;
    }

    if (this.screenStream) {
      this.screenStream.getTracks().forEach((track) => track.stop());
      this.screenStream = null;
    }

    if (this.channel) {
      this.channel.unsubscribe();
      this.channel = null;
    }
  }
}

export const getNetworkQuality = (stats: RTCStatsReport): 'good' | 'medium' | 'poor' => {
  let packetLoss = 0;
  let jitter = 0;

  stats.forEach((report) => {
    if (report.type === 'inbound-rtp' && report.mediaType === 'video') {
      if (report.packetsLost && report.packetsReceived) {
        packetLoss = report.packetsLost / (report.packetsLost + report.packetsReceived);
      }
      if (report.jitter) {
        jitter = report.jitter;
      }
    }
  });

  if (packetLoss > 0.05 || jitter > 0.1) {
    return 'poor';
  } else if (packetLoss > 0.02 || jitter > 0.05) {
    return 'medium';
  }
  return 'good';
};
