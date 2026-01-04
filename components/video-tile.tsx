'use client';

import { useEffect, useRef, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Mic, MicOff, Hand, Signal } from 'lucide-react';
import { StorageAvatar } from './storage-avatar';

interface VideoTileProps {
  stream?: MediaStream;
  participant: {
    id: string;
    user_id: string;
    name: string;
    avatar?: string;
    is_host: boolean;
    is_muted: boolean;
    is_camera_off: boolean;
    is_screen_sharing: boolean;
    hand_raised: boolean;
    network_quality: 'good' | 'medium' | 'poor';
  };
  isLocal?: boolean;
  isSpeaking?: boolean;
  isActiveSpeaker?: boolean;
  className?: string;
}

export function VideoTile({
  stream,
  participant,
  isLocal = false,
  isSpeaking = false,
  isActiveSpeaker = false,
  className = '',
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    const videoElement = videoRef.current;

    if (videoElement && stream) {
      console.log('[VideoTile] Attaching stream to video element:', {
        participantName: participant.name,
        streamId: stream?.id,
        videoTracks: stream?.getVideoTracks?.()?.length || 0,
        audioTracks: stream?.getAudioTracks?.()?.length || 0,
        isLocal,
      });

      // Attach stream to video element
      videoElement.srcObject = stream;

      // Safe property access with null checks
      const videoTracks = stream?.getVideoTracks?.();
      const videoTrack = videoTracks && videoTracks.length > 0 ? videoTracks[0] : null;

      console.log('[VideoTile] Video track status:', {
        participantName: participant.name,
        hasTrack: !!videoTrack,
        readyState: videoTrack?.readyState,
        enabled: videoTrack?.enabled,
        muted: videoTrack?.muted,
        label: videoTrack?.label,
        constraints: videoTrack?.getConstraints?.(),
        settings: videoTrack?.getSettings?.(),
      });

      // Set ready immediately - we'll show video element as soon as stream exists
      setVideoReady(true);

      // Force video to play
      const playVideo = async () => {
        try {
          await videoElement.play();
          console.log('[VideoTile] Video playback started successfully:', participant.name);
        } catch (err) {
          console.error('[VideoTile] Error playing video:', participant.name, err);
        }
      };

      // Play immediately
      playVideo();

      // Also play on loadedmetadata
      videoElement.onloadedmetadata = () => {
        console.log('[VideoTile] Video metadata loaded:', participant.name);
        playVideo();
      };

      const checkVideoState = () => {
        const tracks = stream?.getVideoTracks?.();
        const track = tracks && tracks.length > 0 ? tracks[0] : null;
        const isReady = !!track && !!track.enabled;
        console.log('[VideoTile] Video state changed:', {
          participantName: participant.name,
          readyState: track?.readyState,
          enabled: track?.enabled,
          muted: track?.muted,
          isReady,
        });
        setVideoReady(isReady);
      };

      // Safe property access - reuse videoTracks from above
      if (videoTracks && Array.isArray(videoTracks)) {
        videoTracks.forEach((track) => {
          if (track && typeof track.addEventListener === 'function') {
            track.addEventListener('ended', checkVideoState);
            track.addEventListener('mute', checkVideoState);
            track.addEventListener('unmute', checkVideoState);
          }
        });
      }

      return () => {
        const tracks = stream?.getVideoTracks?.();
        if (tracks && Array.isArray(tracks)) {
          tracks.forEach((track) => {
            if (track && typeof track.removeEventListener === 'function') {
              track.removeEventListener('ended', checkVideoState);
              track.removeEventListener('mute', checkVideoState);
              track.removeEventListener('unmute', checkVideoState);
            }
          });
        }
        if (videoElement) {
          videoElement.onloadedmetadata = null;
        }
      };
    } else {
      console.log('[VideoTile] No stream to attach:', {
        participantName: participant.name,
        hasVideoRef: !!videoElement,
        hasStream: !!stream,
      });
      setVideoReady(false);
    }
  }, [stream, participant.name, isLocal]);

  // CRITICAL: Show video if stream exists AND camera is not explicitly turned off
  // Don't wait for track to be "ready" - just show it
  const showVideo = !!stream && !participant.is_camera_off;

  const videoTracksCount = stream?.getVideoTracks?.()?.length || 0;
  
  console.log('[VideoTile] ===== RENDER DECISION =====', {
    participantName: participant.name,
    hasStream: !!stream,
    streamId: stream?.id,
    videoTrackCount: videoTracksCount,
    is_camera_off: participant.is_camera_off,
    videoReady,
    showVideo,
    isLocal,
    '>>> SHOWING': showVideo ? 'VIDEO ELEMENT' : 'AVATAR',
  });

  const borderColor = isSpeaking
    ? 'border-green-500 border-4'
    : isActiveSpeaker
    ? 'border-yellow-500 border-2'
    : 'border-gray-700';

  const networkColor = {
    good: 'text-green-500',
    medium: 'text-yellow-500',
    poor: 'text-red-500',
  }[participant.network_quality];

  return (
    <Card
      className={`relative bg-gray-900 overflow-hidden transition-all duration-300 ${borderColor} ${className}`}
    >
      <div className="relative w-full h-full">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className="absolute inset-0 w-full h-full object-cover"
          style={{
            transform: isLocal ? 'scaleX(-1)' : 'none',
            backgroundColor: '#1f2937',
            display: showVideo ? 'block' : 'none',
          }}
          onPlay={() => console.log('[VideoTile] ✓ Video PLAYING:', participant.name)}
          onError={(e) => console.error('[VideoTile] ✗ Video ERROR:', participant.name, e)}
          onCanPlay={() => console.log('[VideoTile] ✓ Video CAN PLAY:', participant.name)}
          onLoadStart={() => console.log('[VideoTile] ○ Video LOAD START:', participant.name)}
        />
        {!showVideo && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-800">
            <StorageAvatar
              src={participant.avatar}
              fallback={participant.name[0]?.toUpperCase()}
              className="w-24 h-24"
            />
          </div>
        )}
      </div>

      {participant.hand_raised && (
        <div className="absolute top-2 right-2 bg-yellow-500 text-black p-2 rounded-full animate-bounce">
          <Hand className="w-5 h-5" />
        </div>
      )}

      <div className="absolute top-2 left-2">
        <Badge className={`${networkColor} bg-gray-900/80`}>
          <Signal className="w-3 h-3" />
        </Badge>
      </div>

      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span className="text-white font-medium truncate text-sm">
              {participant.name}
              {isLocal && ' (You)'}
            </span>
            {participant.is_host && (
              <Badge className="bg-yellow-500 text-black text-xs px-2 py-0.5 border-0 flex-shrink-0">
                Admin
              </Badge>
            )}
          </div>
          <div className="flex-shrink-0">
            {participant.is_muted ? (
              <MicOff className="w-4 h-4 text-red-500" />
            ) : (
              <Mic className={`w-4 h-4 ${isSpeaking ? 'text-green-500' : 'text-white'}`} />
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
