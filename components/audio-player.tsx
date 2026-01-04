"use client";

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Play, Pause, Volume2, VolumeX, Download } from 'lucide-react';
import { resolveStorageUrl } from '@/lib/storage';
import { useTranslation } from '@/lib/i18n';

interface AudioPlayerProps {
  src: string;
  className?: string;
  compact?: boolean;
}

export function AudioPlayer({ src, className = '', compact = false }: AudioPlayerProps) {
  const { t } = useTranslation();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [resolvedSrc, setResolvedSrc] = useState<string>('');
  const [playbackRate, setPlaybackRate] = useState(1);

  // Resolve storage URL
  useEffect(() => {
    let mounted = true;

    async function resolve() {
      if (!src) {
        if (mounted) {
          setIsLoading(false);
        }
        return;
      }

      // Check if it's a blob URL (optimistic local preview)
      if (src.startsWith('blob:')) {
        if (mounted) {
          setResolvedSrc(src);
        }
        return;
      }

      try {
        const url = await resolveStorageUrl(src);
        if (mounted && url) {
          setResolvedSrc(url);
        } else if (mounted) {
          console.error('[AudioPlayer] Failed to resolve URL:', src);
          setIsLoading(false);
        }
      } catch (err) {
        console.error('[AudioPlayer] Error resolving URL:', err);
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    resolve();

    return () => {
      mounted = false;
    };
  }, [src]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !resolvedSrc) return;

    // Reset audio source when URL changes
    audio.src = resolvedSrc;
    audio.load();
    setIsLoading(true);
    setCurrentTime(0);
    setDuration(0);

    const handleLoadedMetadata = () => {
      if (audio.duration && !isNaN(audio.duration) && isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
      setIsLoading(false);
    };

    const handleTimeUpdate = () => {
      if (audio.currentTime && !isNaN(audio.currentTime)) {
        setCurrentTime(audio.currentTime);
      }
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      audio.currentTime = 0;
    };

    const handleError = (e: Event) => {
      setIsLoading(false);
      console.error('[AudioPlayer] Audio failed to load:', e);
    };

    const handleCanPlay = () => {
      setIsLoading(false);
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);
    audio.addEventListener('canplay', handleCanPlay);

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('canplay', handleCanPlay);
    };
  }, [resolvedSrc]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.playbackRate = playbackRate;
    }
  }, [volume, playbackRate]);

  const togglePlay = async () => {
    if (!audioRef.current || !resolvedSrc) return;

    try {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        const playPromise = audioRef.current.play();
        if (playPromise !== undefined) {
          await playPromise;
          setIsPlaying(true);
        }
      }
    } catch (error) {
      console.error('[AudioPlayer] Playback failed:', error);
      setIsPlaying(false);
    }
  };

  const handlePlaybackRateChange = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  const handleSeek = (value: number[]) => {
    if (!audioRef.current) return;
    const newTime = value[0];
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleVolumeChange = (value: number[]) => {
    const newVolume = value[0];
    setVolume(newVolume);
    setIsMuted(newVolume === 0);
  };

  const toggleMute = () => {
    if (isMuted) {
      setVolume(1);
      setIsMuted(false);
    } else {
      setVolume(0);
      setIsMuted(true);
    }
  };

  const formatTime = (time: number) => {
    if (isNaN(time)) return '0:00';
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleDownload = async () => {
    if (!resolvedSrc) return;
    try {
      const response = await fetch(resolvedSrc);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audio-${Date.now()}.mp3`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('[AudioPlayer] Download failed:', error);
    }
  };

  if (compact) {
    return (
      <div className={`flex items-center gap-1.5 sm:gap-2 md:gap-3 bg-gray-800/50 rounded-lg p-1.5 sm:p-2 md:p-3 w-full max-w-full sm:min-w-[200px] sm:max-w-[320px] ${className}`}>
        <audio ref={audioRef} preload="metadata" crossOrigin="anonymous" />
        <Button
          variant="ghost"
          size="icon"
          onClick={togglePlay}
          onTouchEnd={(e) => {
            e.preventDefault();
            if (!isLoading && resolvedSrc) {
              togglePlay();
            }
          }}
          disabled={isLoading || !resolvedSrc}
          className="h-10 w-10 sm:h-11 sm:w-11 md:h-12 md:w-12 rounded-full bg-amber-500 hover:bg-amber-600 text-white flex-shrink-0 disabled:opacity-50 touch-manipulation min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px]"
          style={{ touchAction: 'manipulation' }}
          aria-label={isPlaying ? t('audio.pauseAudio') : t('audio.playAudio')}
        >
          {isLoading ? (
            <div className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : isPlaying ? (
            <Pause className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6" fill="currentColor" />
          ) : (
            <Play className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 ml-0.5" fill="currentColor" />
          )}
        </Button>
        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <Slider
            value={[currentTime]}
            max={duration || 0.1}
            step={0.1}
            onValueChange={handleSeek}
            className="cursor-pointer touch-manipulation w-full"
            style={{ touchAction: 'manipulation' }}
            aria-label="Audio progress"
            disabled={!resolvedSrc || isLoading}
          />
          <div className="flex items-center justify-between text-[10px] sm:text-xs text-gray-400">
            <span className="truncate">{formatTime(currentTime)}</span>
            <span className="truncate ml-1">{formatTime(duration)}</span>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-0.5 sm:gap-1 flex-shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handlePlaybackRateChange(1)}
            onTouchEnd={(e) => {
              e.preventDefault();
              handlePlaybackRateChange(1);
            }}
            className={`h-7 w-7 sm:h-8 sm:w-8 md:h-9 md:w-9 px-1.5 sm:px-2 text-[10px] sm:text-xs touch-manipulation min-w-[36px] min-h-[36px] sm:min-w-[44px] sm:min-h-[44px] ${playbackRate === 1 ? 'bg-amber-500 text-white' : 'text-gray-400 hover:text-gray-200'}`}
            style={{ touchAction: 'manipulation' }}
            title="1x speed"
          >
            1x
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handlePlaybackRateChange(1.5)}
            onTouchEnd={(e) => {
              e.preventDefault();
              handlePlaybackRateChange(1.5);
            }}
            className={`h-7 w-7 sm:h-8 sm:w-8 md:h-9 md:w-9 px-1.5 sm:px-2 text-[10px] sm:text-xs touch-manipulation min-w-[36px] min-h-[36px] sm:min-w-[44px] sm:min-h-[44px] ${playbackRate === 1.5 ? 'bg-amber-500 text-white' : 'text-gray-400 hover:text-gray-200'}`}
            style={{ touchAction: 'manipulation' }}
            title="1.5x speed"
          >
            1.5x
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handlePlaybackRateChange(2)}
            onTouchEnd={(e) => {
              e.preventDefault();
              handlePlaybackRateChange(2);
            }}
            className={`h-7 w-7 sm:h-8 sm:w-8 md:h-9 md:w-9 px-1.5 sm:px-2 text-[10px] sm:text-xs touch-manipulation min-w-[36px] min-h-[36px] sm:min-w-[44px] sm:min-h-[44px] ${playbackRate === 2 ? 'bg-amber-500 text-white' : 'text-gray-400 hover:text-gray-200'}`}
            style={{ touchAction: 'manipulation' }}
            title="2x speed"
          >
            2x
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-3 bg-gray-800/50 rounded-lg p-4 min-w-[280px] max-w-[400px] ${className}`}>
      <audio ref={audioRef} preload="metadata" crossOrigin="anonymous" />

      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={togglePlay}
          disabled={isLoading || !resolvedSrc}
          className="h-12 w-12 rounded-full bg-amber-500 hover:bg-amber-600 text-white flex-shrink-0 disabled:opacity-50"
          aria-label={isPlaying ? t('audio.pauseAudio') : t('audio.playAudio')}
        >
          {isLoading ? (
            <div className="h-6 w-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : isPlaying ? (
            <Pause className="h-6 w-6" fill="currentColor" />
          ) : (
            <Play className="h-6 w-6 ml-0.5" fill="currentColor" />
          )}
        </Button>

        <div className="flex-1 min-w-0">
          <Slider
            value={[currentTime]}
            max={duration || 0.1}
            step={0.1}
            onValueChange={handleSeek}
            className="cursor-pointer"
            aria-label="Audio progress"
            disabled={!resolvedSrc || isLoading}
          />
          <div className="flex items-center justify-between text-xs text-gray-400 mt-1">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={handleDownload}
          disabled={!resolvedSrc}
          className="h-8 w-8 text-gray-400 hover:text-gray-100 disabled:opacity-50"
          aria-label="Download audio"
        >
          <Download className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleMute}
          className="h-8 w-8 text-gray-400 hover:text-gray-100"
          aria-label={isMuted ? 'Unmute' : 'Mute'}
        >
          {isMuted || volume === 0 ? (
            <VolumeX className="h-4 w-4" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
        </Button>
        <Slider
          value={[volume]}
          max={1}
          step={0.01}
          onValueChange={handleVolumeChange}
          className="w-24 cursor-pointer"
          aria-label="Volume control"
        />
        <div className="flex items-center gap-1 ml-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handlePlaybackRateChange(1)}
            className={`h-7 px-2 text-xs ${playbackRate === 1 ? 'bg-amber-500 text-white' : 'text-gray-400 hover:text-gray-200'}`}
            title="1x speed"
          >
            1x
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handlePlaybackRateChange(1.5)}
            className={`h-7 px-2 text-xs ${playbackRate === 1.5 ? 'bg-amber-500 text-white' : 'text-gray-400 hover:text-gray-200'}`}
            title="1.5x speed"
          >
            1.5x
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handlePlaybackRateChange(2)}
            className={`h-7 px-2 text-xs ${playbackRate === 2 ? 'bg-amber-500 text-white' : 'text-gray-400 hover:text-gray-200'}`}
            title="2x speed"
          >
            2x
          </Button>
        </div>
      </div>
    </div>
  );
}
