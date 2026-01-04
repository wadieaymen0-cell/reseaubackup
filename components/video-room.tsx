'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { VideoRoomManager } from '@/lib/webrtc-video';
import { VideoTile } from './video-tile';
import { VideoControlBar } from './video-control-bar';
import { VideoChatSidebar } from './video-chat-sidebar';
import { VideoParticipantsList } from './video-participants-list';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Card } from './ui/card';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './ui/alert-dialog';
import { Video, Mic, Loader2, AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface VideoRoomProps {
  roomId: string;
  eventId: string;
  event: {
    title: string;
    host_id: string;
  };
  currentUser: {
    id: string;
    name: string;
    avatar?: string;
  };
  isHost: boolean;
}

interface Participant {
  id: string;
  user_id: string;
  peer_id: string;
  name: string;
  avatar?: string;
  is_host: boolean;
  is_muted: boolean;
  is_camera_off: boolean;
  is_screen_sharing: boolean;
  hand_raised: boolean;
  network_quality: 'good' | 'medium' | 'poor';
  stream?: MediaStream;
}

interface ChatMessage {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_is_admin: boolean;
  message: string;
  created_at: string;
}

export function VideoRoom({ roomId, eventId, event, currentUser, isHost }: VideoRoomProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [joined, setJoined] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [participants, setParticipants] = useState<Participant[]>([]);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);

  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);

  const [showChat, setShowChat] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);

  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [myParticipantId, setMyParticipantId] = useState<string | null>(null);

  const videoManagerRef = useRef<VideoRoomManager | null>(null);
  const signalingChannelRef = useRef<any>(null);
  const chatChannelRef = useRef<any>(null);

  // Camera diagnostic function
  const testCamera = async () => {
    console.log('[CAMERA DIAGNOSTIC] Starting camera test...');
    try {
      // Check if mediaDevices API is available
      if (!navigator?.mediaDevices?.getUserMedia) {
        console.warn('[CAMERA DIAGNOSTIC] Media devices API not available');
        return false;
      }

      const testStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
        },
        audio: true,
      });

      // Safe property access
      const videoTracks = testStream?.getVideoTracks?.() || [];
      const audioTracks = testStream?.getAudioTracks?.() || [];

      console.log('[CAMERA DIAGNOSTIC] Camera stream obtained successfully:', {
        streamId: testStream?.id,
        videoTracks: videoTracks.map(t => ({
          id: t?.id,
          label: t?.label,
          enabled: t?.enabled,
          readyState: t?.readyState,
          muted: t?.muted,
          settings: t?.getSettings?.(),
          constraints: t?.getConstraints?.(),
        })),
        audioTracks: audioTracks.map(t => ({
          id: t?.id,
          label: t?.label,
          enabled: t?.enabled,
          readyState: t?.readyState,
          muted: t?.muted,
        })),
      });

      // Create a test video element
      const testVideo = document.createElement('video');
      testVideo.srcObject = testStream;
      testVideo.autoplay = true;
      testVideo.playsInline = true;
      testVideo.muted = true;
      testVideo.style.position = 'fixed';
      testVideo.style.top = '10px';
      testVideo.style.right = '10px';
      testVideo.style.width = '200px';
      testVideo.style.zIndex = '9999';
      testVideo.style.border = '3px solid lime';
      document.body.appendChild(testVideo);

      testVideo.onloadedmetadata = () => {
        console.log('[CAMERA DIAGNOSTIC] Test video metadata loaded');
      };

      testVideo.onplay = () => {
        console.log('[CAMERA DIAGNOSTIC] Test video is playing!');
      };

      testVideo.onerror = (e) => {
        console.error('[CAMERA DIAGNOSTIC] Test video error:', e);
      };

      await testVideo.play();
      console.log('[CAMERA DIAGNOSTIC] Test video play() called successfully');

      // Clean up after 5 seconds
      setTimeout(() => {
        console.log('[CAMERA DIAGNOSTIC] Cleaning up test video');
        const tracks = testStream?.getTracks?.();
        if (tracks && Array.isArray(tracks)) {
          tracks.forEach(track => {
            if (track && typeof track.stop === 'function') {
              track.stop();
            }
          });
        }
        if (testVideo && testVideo.parentNode) {
          document.body.removeChild(testVideo);
        }
      }, 5000);

      return true;
    } catch (err: any) {
      console.error('[CAMERA DIAGNOSTIC] Camera test FAILED:', {
        error: err.message,
        name: err.name,
        stack: err.stack,
      });
      return false;
    }
  };

  useEffect(() => {
    // Run camera diagnostic on mount
    testCamera();

    checkRoomAndJoin();

    return () => {
      cleanup();
    };
  }, []);

  const checkRoomAndJoin = async () => {
    try {
      const { data: room, error: roomError } = await supabase
        .from('video_rooms')
        .select('*')
        .eq('id', roomId)
        .single();

      if (roomError || !room || !room.is_active) {
        setError('Room not found or has ended');
        setLoading(false);
        return;
      }

      if (room.is_locked && !isHost) {
        setError('Room is locked by the host');
        setLoading(false);
        return;
      }

      await cleanupStaleParticipants();

      setLoading(false);
    } catch (err) {
      setError('Failed to check room status');
      setLoading(false);
    }
  };

  const cleanupStaleParticipants = async () => {
    try {
      console.log('Cleaning up stale participants...');
      await supabase
        .from('room_participants')
        .update({ left_at: new Date().toISOString() })
        .eq('room_id', roomId)
        .eq('user_id', currentUser.id)
        .is('left_at', null);

      console.log('Stale participants cleaned up');
    } catch (err) {
      console.error('Error cleaning up stale participants:', err);
    }
  };

  const requestPermissions = async () => {
    try {
      // Check if mediaDevices API is available
      if (!navigator?.mediaDevices?.getUserMedia) {
        toast({
          title: 'Permission Denied',
          description: 'Media devices API not available',
          variant: 'destructive',
        });
        return false;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: true,
      });
      
      // Safe property access
      const tracks = stream?.getTracks?.();
      if (tracks && Array.isArray(tracks)) {
        tracks.forEach(track => {
          if (track && typeof track.stop === 'function') {
            track.stop();
          }
        });
      }
      return true;
    } catch (err) {
      toast({
        title: 'Permission Denied',
        description: 'Please allow camera and microphone access to join the call',
        variant: 'destructive',
      });
      return false;
    }
  };

  const joinRoom = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    try {
      setLoading(true);
      setError(null);

      console.log('Starting join process...');
      const peerId = `${currentUser.id}-${Date.now()}`;

      console.log('Creating VideoRoomManager...');
      const manager = new VideoRoomManager(peerId, {
        onRemoteStream: handleRemoteStream,
        onPeerLeft: handlePeerLeft,
        onError: handleWebRTCError,
      });

      videoManagerRef.current = manager;

      console.log('Getting local stream...');
      const stream = await manager.getLocalStream({
        audio: true,
        video: true,
      });

      setLocalStream(stream);
      
      // Safe property access
      const videoTracks = stream?.getVideoTracks?.() || [];
      const audioTracks = stream?.getAudioTracks?.() || [];
      
      console.log('[VideoRoom] Local stream set to state:', {
        streamId: stream?.id,
        hasVideoTracks: videoTracks.length > 0,
        hasAudioTracks: audioTracks.length > 0,
        isCameraOff: isCameraOff,
      });

      console.log('Checking for existing participant...');
      const { data: existingParticipant } = await supabase
        .from('room_participants')
        .select('*')
        .eq('room_id', roomId)
        .eq('user_id', currentUser.id)
        .maybeSingle();

      let participant;

      if (existingParticipant) {
        console.log('Found existing participant, updating...');
        const { data: updatedParticipant, error: updateError } = await supabase
          .from('room_participants')
          .update({
            peer_id: peerId,
            is_host: isHost,
            left_at: null,
            joined_at: new Date().toISOString(),
            is_muted: false,
            is_camera_off: false,
            is_screen_sharing: false,
            hand_raised: false,
            hand_raised_at: null,
          })
          .eq('id', existingParticipant.id)
          .select()
          .single();

        if (updateError) {
          console.error('Participant update error:', updateError);
          throw new Error(`Failed to rejoin room: ${updateError.message}`);
        }

        participant = updatedParticipant;
        console.log('Participant updated:', participant);
      } else {
        console.log('Creating new participant...');
        const { data: newParticipant, error: insertError } = await supabase
          .from('room_participants')
          .insert({
            room_id: roomId,
            user_id: currentUser.id,
            peer_id: peerId,
            is_host: isHost,
          })
          .select()
          .single();

        if (insertError) {
          console.error('Participant insert error:', insertError);
          throw new Error(`Failed to join room: ${insertError.message}`);
        }

        participant = newParticipant;
        console.log('Participant created:', participant);
      }

      setMyParticipantId(participant.id);

      console.log('Setting up signaling...');
      setupSignaling(peerId, manager);

      console.log('Setting up chat...');
      setupChat();

      console.log('Subscribing to participants...');
      subscribeToParticipants();

      console.log('Join complete!');
      setJoined(true);
      setLoading(false);
    } catch (err: any) {
      console.error('Error joining room:', err);
      const errorMessage = err.message || 'Failed to join room';
      console.error('Error message:', errorMessage);

      toast({
        title: 'Failed to Join',
        description: errorMessage,
        variant: 'destructive',
      });

      setError(errorMessage);
      setLoading(false);

      if (videoManagerRef.current) {
        videoManagerRef.current.cleanup();
        videoManagerRef.current = null;
      }

      if (localStream) {
        const tracks = localStream?.getTracks?.();
        if (tracks && Array.isArray(tracks)) {
          tracks.forEach(track => {
            if (track && typeof track.stop === 'function') {
              track.stop();
            }
          });
        }
        setLocalStream(null);
      }
    }
  };

  const setupSignaling = (peerId: string, manager: VideoRoomManager) => {
    const channel = supabase.channel(`room-${roomId}-signaling`);

    channel
      .on('broadcast', { event: 'offer' }, ({ payload }) => {
        if (payload.to === peerId) {
          manager.handleOffer(payload.from, payload.offer);
        }
      })
      .on('broadcast', { event: 'answer' }, ({ payload }) => {
        if (payload.to === peerId) {
          manager.handleAnswer(payload.from, payload.answer);
        }
      })
      .on('broadcast', { event: 'ice-candidate' }, ({ payload }) => {
        if (payload.to === peerId) {
          manager.handleIceCandidate(payload.from, payload.candidate);
        }
      })
      .on('broadcast', { event: 'new-peer' }, ({ payload }) => {
        if (payload.peerId !== peerId) {
          manager.createOffer(payload.peerId);
        }
      })
      .subscribe();

    manager.setSignalingChannel(channel);
    signalingChannelRef.current = channel;

    channel.send({
      type: 'broadcast',
      event: 'new-peer',
      payload: { peerId },
    });
  };

  const setupChat = () => {
    const channel = supabase
      .channel(`room-${roomId}-chat`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'room_chat_messages',
          filter: `room_id=eq.${roomId}`,
        },
        async (payload) => {
          // Safe property access for payload
          if (!payload?.new) return;

          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name')
            .eq('id', payload.new.sender_id)
            .single();

          const { data: isAdmin } = await supabase
            .from('event_admins')
            .select('id')
            .eq('user_id', payload.new.sender_id)
            .maybeSingle();

          const newMessage: ChatMessage = {
            id: payload.new.id,
            sender_id: payload.new.sender_id,
            sender_name: profile?.full_name || 'Unknown',
            sender_is_admin: !!isAdmin,
            message: payload.new.message,
            created_at: payload.new.created_at,
          };

          setMessages((prev) => [...prev, newMessage]);
          if (!showChat && payload.new.sender_id !== currentUser.id) {
            setUnreadMessages((prev) => prev + 1);
          }
        }
      )
      .subscribe();

    chatChannelRef.current = channel;

    loadChatHistory();
  };

  const loadChatHistory = async () => {
    const { data, error } = await supabase
      .from('room_chat_messages')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: true })
      .limit(100);

    if (data) {
      const messagesWithProfiles = await Promise.all(
        data.map(async (msg) => {
          const [{ data: profile }, { data: isAdmin }] = await Promise.all([
            supabase.from('profiles').select('full_name').eq('id', msg.sender_id).single(),
            supabase.from('event_admins').select('id').eq('user_id', msg.sender_id).maybeSingle(),
          ]);

          return {
            id: msg.id,
            sender_id: msg.sender_id,
            sender_name: profile?.full_name || 'Unknown',
            sender_is_admin: !!isAdmin,
            message: msg.message,
            created_at: msg.created_at,
          };
        })
      );

      setMessages(messagesWithProfiles);
    }
  };

  const subscribeToParticipants = () => {
    const channel = supabase
      .channel(`room-${roomId}-participants`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'room_participants',
          filter: `room_id=eq.${roomId}`,
        },
        () => {
          loadParticipants();
        }
      )
      .subscribe();

    loadParticipants();
  };

  const loadParticipants = async () => {
    const { data, error } = await supabase
      .from('room_participants')
      .select('*, profiles(full_name, avatar_url)')
      .eq('room_id', roomId)
      .is('left_at', null);

    if (data) {
      const participantsData: Participant[] = data.map((p: any) => ({
        id: p.id,
        user_id: p.user_id,
        peer_id: p.peer_id,
        name: p.profiles?.full_name || 'Unknown',
        avatar: p.profiles?.avatar_url,
        is_host: p.is_host,
        is_muted: p.is_muted,
        is_camera_off: p.is_camera_off,
        is_screen_sharing: p.is_screen_sharing,
        hand_raised: p.hand_raised,
        network_quality: p.network_quality,
      }));

      setParticipants(participantsData);
    }
  };

  const handleRemoteStream = useCallback((peerId: string, stream: MediaStream) => {
    setParticipants((prev) =>
      prev.map((p) => (p.peer_id === peerId ? { ...p, stream } : p))
    );
  }, []);

  const handlePeerLeft = useCallback((peerId: string) => {
    setParticipants((prev) => prev.filter((p) => p.peer_id !== peerId));
  }, []);

  const handleWebRTCError = useCallback((error: Error) => {
    console.error('WebRTC Error:', error);
    toast({
      title: 'Connection Error',
      description: error.message,
      variant: 'destructive',
    });
  }, [toast]);

  const toggleMic = async () => {
    if (videoManagerRef.current) {
      const newMutedState = !isMuted;
      videoManagerRef.current.toggleAudio(!newMutedState);
      setIsMuted(newMutedState);

      if (myParticipantId) {
        await supabase
          .from('room_participants')
          .update({ is_muted: newMutedState })
          .eq('id', myParticipantId);
      }
    }
  };

  const toggleCamera = async () => {
    if (videoManagerRef.current) {
      const newCameraState = !isCameraOff;
      videoManagerRef.current.toggleVideo(!newCameraState);
      setIsCameraOff(newCameraState);

      if (myParticipantId) {
        await supabase
          .from('room_participants')
          .update({ is_camera_off: newCameraState })
          .eq('id', myParticipantId);
      }
    }
  };

  const toggleScreenShare = async () => {
    if (!videoManagerRef.current) return;

    try {
      if (isScreenSharing) {
        videoManagerRef.current.stopScreenShare();
        setScreenStream(null);
        setIsScreenSharing(false);
      } else {
        const stream = await videoManagerRef.current.startScreenShare();
        setScreenStream(stream);
        setIsScreenSharing(true);
      }

      if (myParticipantId) {
        await supabase
          .from('room_participants')
          .update({ is_screen_sharing: !isScreenSharing })
          .eq('id', myParticipantId);
      }
    } catch (err) {
      console.error('Screen share error:', err);
    }
  };

  const toggleHand = async () => {
    const newHandState = !isHandRaised;
    setIsHandRaised(newHandState);

    if (myParticipantId) {
      await supabase
        .from('room_participants')
        .update({
          hand_raised: newHandState,
          hand_raised_at: newHandState ? new Date().toISOString() : null,
        })
        .eq('id', myParticipantId);
    }
  };

  const toggleChat = () => {
    setShowChat(!showChat);
    if (!showChat) {
      setUnreadMessages(0);
    }
  };

  const sendMessage = async (message: string) => {
    await supabase.from('room_chat_messages').insert({
      room_id: roomId,
      sender_id: currentUser.id,
      message,
    });
  };

  const muteParticipant = async (participantId: string) => {
    await supabase
      .from('room_participants')
      .update({ is_muted: true })
      .eq('id', participantId);

    toast({
      title: 'Participant Muted',
      description: 'The participant has been muted',
    });
  };

  const removeParticipant = async (participantId: string) => {
    await supabase
      .from('room_participants')
      .update({ left_at: new Date().toISOString() })
      .eq('id', participantId);

    toast({
      title: 'Participant Removed',
      description: 'The participant has been removed from the call',
    });
  };

  const leaveRoom = async () => {
    cleanup();
    router.push('/events');
  };

  const cleanup = (fullCleanup = true) => {
    if (videoManagerRef.current) {
      videoManagerRef.current.cleanup();
      videoManagerRef.current = null;
    }

    if (signalingChannelRef.current) {
      signalingChannelRef.current.unsubscribe();
      signalingChannelRef.current = null;
    }

    if (chatChannelRef.current) {
      chatChannelRef.current.unsubscribe();
      chatChannelRef.current = null;
    }

    if (myParticipantId && fullCleanup) {
      supabase
        .from('room_participants')
        .update({ left_at: new Date().toISOString() })
        .eq('id', myParticipantId);
    }
  };

  if (loading) {
    return (
      <div className="h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-blue-500 animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Joining room...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-screen bg-gray-950 flex items-center justify-center">
        <Card className="bg-gray-900 border-gray-800 p-8 max-w-md">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2 text-center">Unable to Join</h2>
          <p className="text-gray-400 mb-6 text-center">{error}</p>
          <Button onClick={() => router.push('/events')} className="w-full">
            Return to Events
          </Button>
        </Card>
      </div>
    );
  }

  if (!joined) {
    return (
      <div className="h-screen bg-gray-950 flex items-center justify-center p-4">
        <Card className="bg-gray-900 border-gray-800 p-8 max-w-md w-full">
          <div className="text-center mb-6">
            <h2 className="text-2xl font-bold text-white mb-2">{event.title}</h2>
            <p className="text-gray-400">Ready to join?</p>
          </div>

          <div className="space-y-4 mb-6">
            <div className="flex items-center gap-3 text-sm text-gray-400">
              <Mic className="w-5 h-5" />
              <span>Microphone will be enabled</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-gray-400">
              <Video className="w-5 h-5" />
              <span>Camera will be enabled</span>
            </div>
          </div>

          <Button onClick={joinRoom} className="w-full bg-blue-600 hover:bg-blue-700 text-white">
            Join Room
          </Button>
        </Card>
      </div>
    );
  }

  const myParticipant: Participant = {
    id: myParticipantId || '',
    user_id: currentUser.id,
    peer_id: (videoManagerRef.current as any)?.myPeerId || '',
    name: currentUser.name,
    avatar: currentUser.avatar,
    is_host: isHost,
    is_muted: isMuted,
    is_camera_off: isCameraOff,
    is_screen_sharing: isScreenSharing,
    hand_raised: isHandRaised,
    network_quality: 'good',
    stream: localStream || undefined,
  };

  console.log('[VideoRoom] myParticipant created:', {
    name: myParticipant.name,
    is_camera_off: myParticipant.is_camera_off,
    hasStream: !!myParticipant.stream,
    streamId: myParticipant.stream?.id,
    videoTracks: myParticipant.stream?.getVideoTracks?.()?.length || 0,
  });

  const allParticipants = [myParticipant, ...participants.filter(p => p.user_id !== currentUser.id)];

  return (
    <div className="h-screen bg-gray-950 flex flex-col">
      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 flex flex-col">
          <div className="bg-gray-900 border-b border-gray-800 p-3 sm:p-4">
            <div className="flex items-center justify-between max-w-7xl mx-auto">
              <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                <h1 className="text-base sm:text-xl font-bold text-white truncate">{event.title}</h1>
                <Badge className="bg-red-500 text-white animate-pulse text-xs">LIVE</Badge>
                <Badge className="bg-gray-800 text-gray-300 text-xs hidden sm:inline-flex">
                  {allParticipants.length} {allParticipants.length === 1 ? 'participant' : 'participants'}
                </Badge>
                <Badge className="bg-gray-800 text-gray-300 text-xs sm:hidden">
                  {allParticipants.length}
                </Badge>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-4">
            <div className="max-w-7xl mx-auto">
              {isScreenSharing && screenStream && (
                <div className="mb-4">
                  <Card className="bg-gray-900 border-gray-800 overflow-hidden">
                    <video
                      ref={(ref) => {
                        if (ref && screenStream) {
                          ref.srcObject = screenStream;
                        }
                      }}
                      autoPlay
                      playsInline
                      className="w-full"
                    />
                    <div className="p-3 bg-blue-500/20 border-t border-blue-500/30">
                      <p className="text-sm text-blue-200 text-center">You&apos;re sharing your screen</p>
                    </div>
                  </Card>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-4">
                {allParticipants.map((participant) => (
                  <VideoTile
                    key={participant.id}
                    stream={participant.stream}
                    participant={participant}
                    isLocal={participant.user_id === currentUser.id}
                    className="aspect-video min-h-[200px] sm:min-h-0"
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {showChat && (
          <div className="fixed inset-0 md:relative md:w-96 md:border-l border-gray-800 bg-gray-950 z-50 md:z-auto">
            <VideoChatSidebar
              messages={messages}
              onSendMessage={sendMessage}
              onClose={() => setShowChat(false)}
              currentUserId={currentUser.id}
            />
          </div>
        )}

        {showParticipants && (
          <div className="fixed inset-0 md:relative md:w-96 md:border-l border-gray-800 bg-gray-950 z-50 md:z-auto">
            <VideoParticipantsList
              participants={allParticipants}
              onClose={() => setShowParticipants(false)}
              isHost={isHost}
              onMuteParticipant={isHost ? muteParticipant : undefined}
              onRemoveParticipant={isHost ? removeParticipant : undefined}
              currentUserId={currentUser.id}
            />
          </div>
        )}
      </div>

      <VideoControlBar
        isMuted={isMuted}
        isCameraOff={isCameraOff}
        isScreenSharing={isScreenSharing}
        isHandRaised={isHandRaised}
        unreadMessages={unreadMessages}
        onToggleMic={toggleMic}
        onToggleCamera={toggleCamera}
        onToggleScreenShare={toggleScreenShare}
        onToggleHand={toggleHand}
        onToggleChat={toggleChat}
        onToggleParticipants={() => setShowParticipants(!showParticipants)}
        onLeave={() => setShowLeaveDialog(true)}
      />

      <AlertDialog open={showLeaveDialog} onOpenChange={setShowLeaveDialog}>
        <AlertDialogContent className="bg-gray-900 border-gray-800">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Leave Call</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400">
              Are you sure you want to leave this call?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-gray-800 text-white border-gray-700">
              Stay
            </AlertDialogCancel>
            <AlertDialogAction onClick={leaveRoom} className="bg-red-500 hover:bg-red-600 text-white">
              Leave
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
