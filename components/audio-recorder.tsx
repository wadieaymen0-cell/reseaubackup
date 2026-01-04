"use client";

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Mic, Square, Trash2, Send, Play, Pause, Volume2, MoreVertical } from 'lucide-react';
import { toast } from 'sonner';

interface AudioRecorderProps {
  onRecordingComplete: (audioBlob: Blob) => void;
  onCancel: () => void;
}

export function AudioRecorder({ onRecordingComplete, onCancel }: AudioRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    startRecording();
    return () => {
      stopRecording();
      if (streamRef.current) {
        const tracks = streamRef.current?.getTracks?.();
        if (tracks && Array.isArray(tracks)) {
          tracks.forEach(track => {
            if (track && typeof track.stop === 'function') {
              track.stop();
            }
          });
        }
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  const startRecording = async () => {
    try {
      // Check if mediaDevices is supported
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        toast.error('Audio recording not supported', {
          description: 'Please use a modern browser like Chrome, Firefox, or Safari.'
        });
        onCancel();
        return;
      }

      // Check if the page is served over HTTPS (required for getUserMedia in production)
      if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') {
        toast.error('Secure connection required', {
          description: 'Audio recording requires HTTPS. Please ensure the site is accessed via HTTPS.'
        });
        onCancel();
        return;
      }

      // Removed toast notifications as requested
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(audioBlob);
        setAudioUrl(url);
      };

      mediaRecorder.start();
      setIsRecording(true);
      // Removed toast notification as requested

      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (error: any) {
      console.error('Error accessing microphone:', error);

      // Provide specific error messages
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        toast.error('Microphone access denied', {
          description: 'Please allow microphone permissions in your browser settings and try again.'
        });
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        toast.error('No microphone found', {
          description: 'Please connect a microphone and try again.'
        });
      } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
        toast.error('Microphone in use', {
          description: 'Microphone is already in use by another application. Please close other apps using the microphone.'
        });
      } else {
        toast.error('Failed to access microphone', {
          description: error.message || 'Unknown error occurred'
        });
      }

      onCancel();
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (streamRef.current) {
        const tracks = streamRef.current?.getTracks?.();
        if (tracks && Array.isArray(tracks)) {
          tracks.forEach(track => {
            if (track && typeof track.stop === 'function') {
              track.stop();
            }
          });
        }
      }
    }
  };

  const handleSend = () => {
    if (audioChunksRef.current.length > 0) {
      const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
      onRecordingComplete(audioBlob);
    }
  };

  const handleDelete = () => {
    if (streamRef.current) {
      const tracks = streamRef.current?.getTracks?.();
      if (tracks && Array.isArray(tracks)) {
        tracks.forEach(track => {
          if (track && typeof track.stop === 'function') {
            track.stop();
          }
        });
      }
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    onCancel();
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Audio playback handlers
  useEffect(() => {
    if (audioRef.current && audioUrl) {
      const audio = audioRef.current;
      
      const updateTime = () => setCurrentTime(audio.currentTime);
      const updateDuration = () => setDuration(audio.duration);
      const handlePlay = () => setIsPlaying(true);
      const handlePause = () => setIsPlaying(false);
      const handleEnded = () => {
        setIsPlaying(false);
        setCurrentTime(0);
      };

      audio.addEventListener('timeupdate', updateTime);
      audio.addEventListener('loadedmetadata', updateDuration);
      audio.addEventListener('play', handlePlay);
      audio.addEventListener('pause', handlePause);
      audio.addEventListener('ended', handleEnded);

      return () => {
        audio.removeEventListener('timeupdate', updateTime);
        audio.removeEventListener('loadedmetadata', updateDuration);
        audio.removeEventListener('play', handlePlay);
        audio.removeEventListener('pause', handlePause);
        audio.removeEventListener('ended', handleEnded);
      };
    }
  }, [audioUrl]);

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (audioRef.current) {
      const newTime = parseFloat(e.target.value);
      audioRef.current.currentTime = newTime;
      setCurrentTime(newTime);
    }
  };

  const progressPercentage = duration > 0 ? (currentTime / duration) * 100 : 0;

  // Recording state UI
  if (isRecording) {
    return (
      <div className="fixed bottom-0 left-0 right-0 bg-gray-800 border-t border-gray-700 px-3 sm:px-4 py-3 z-50 safe-area-inset-bottom">
        <div className="max-w-screen-xl mx-auto flex items-center gap-2">
          <div className="flex items-center gap-2 bg-gray-900 rounded-lg p-2 flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-shrink-0">
              <div className="h-3 w-3 bg-red-500 rounded-full animate-pulse" />
              <span className="text-gray-300 text-xs sm:text-sm font-medium whitespace-nowrap">Recording...</span>
            </div>
            <span className="text-amber-400 text-xs sm:text-sm font-mono flex-shrink-0 ml-auto">{formatTime(recordingTime)}</span>
            <Button
              variant="ghost"
              size="icon"
              onClick={stopRecording}
              onTouchEnd={(e) => {
                e.preventDefault();
                stopRecording();
              }}
              className="w-10 h-10 flex-shrink-0 rounded-lg hover:bg-gray-700 touch-manipulation min-w-[44px] min-h-[44px]"
              style={{ touchAction: 'manipulation' }}
            >
              <Square className="h-4 w-4 text-red-500 fill-red-500" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Audio playback state UI (fixed bottom bar)
  if (audioUrl) {
    return (
      <div className="fixed bottom-0 left-0 right-0 bg-gray-800 border-t border-gray-700 px-3 sm:px-4 py-3 z-50 safe-area-inset-bottom">
        <div className="max-w-screen-xl mx-auto flex items-center gap-2">
          {/* Audio Player - Flexible width */}
          <div className="flex-1 bg-gray-900 rounded-lg p-2 flex items-center gap-2 min-w-0">
            {/* Play Button */}
            <Button
              variant="ghost"
              size="icon"
              onClick={togglePlay}
              className="w-10 h-10 flex-shrink-0 bg-gradient-to-br from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 rounded-full flex items-center justify-center touch-manipulation min-w-[44px] min-h-[44px]"
              style={{ touchAction: 'manipulation' }}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 text-gray-900" fill="currentColor" />
              ) : (
                <Play className="w-4 h-4 text-gray-900 ml-0.5" fill="currentColor" />
              )}
            </Button>

            {/* Time */}
            <span className="text-white text-xs flex-shrink-0 whitespace-nowrap">{formatTime(currentTime)}</span>

            {/* Progress Bar */}
            <div className="flex-1 h-1 bg-gray-700 rounded-full min-w-[40px] relative">
              <input
                type="range"
                min="0"
                max={duration || 0.1}
                value={currentTime}
                onChange={handleSeek}
                step="0.1"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                style={{ WebkitAppearance: 'none', appearance: 'none' }}
              />
              <div 
                className="h-full bg-gradient-to-r from-amber-500 to-yellow-500 rounded-full transition-all duration-100 pointer-events-none" 
                style={{ width: `${progressPercentage}%` }}
              />
            </div>

            {/* Duration */}
            <span className="text-white text-xs flex-shrink-0 whitespace-nowrap">/ {formatTime(duration)}</span>

            {/* Volume */}
            <Button
              variant="ghost"
              size="icon"
              className="w-8 h-8 flex-shrink-0 text-gray-400 hover:text-white touch-manipulation min-w-[44px] min-h-[44px]"
              style={{ touchAction: 'manipulation' }}
            >
              <Volume2 className="w-4 h-4" />
            </Button>
          </div>

          {/* Delete Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={handleDelete}
            onTouchEnd={(e) => {
              e.preventDefault();
              handleDelete();
            }}
            className="w-11 h-11 flex-shrink-0 bg-red-600 hover:bg-red-700 rounded-lg flex items-center justify-center touch-manipulation min-w-[44px] min-h-[44px]"
            style={{ touchAction: 'manipulation' }}
          >
            <Trash2 className="w-5 h-5 text-white" />
          </Button>

          {/* Send Button */}
          <Button
            onClick={handleSend}
            onTouchEnd={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="w-11 h-11 flex-shrink-0 bg-gradient-to-br from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 rounded-lg flex items-center justify-center touch-manipulation min-w-[44px] min-h-[44px]"
            style={{ touchAction: 'manipulation' }}
          >
            <Send className="w-5 h-5 text-gray-900" />
          </Button>

          {/* Hidden audio element */}
          <audio
            ref={audioRef}
            src={audioUrl}
            preload="metadata"
            className="hidden"
          />
        </div>
      </div>
    );
  }

  return null;
}

export default AudioRecorder;
