'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import { VideoRoom } from '@/components/video-room';
import { Loader as Loader2, CircleAlert as AlertCircle } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function LiveRoomPage() {
  const params = useParams();
  const eventId = params?.id as string;
  const router = useRouter();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [event, setEvent] = useState<any>(null);
  const [room, setRoom] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [isHost, setIsHost] = useState(false);

  useEffect(() => {
    if (!user) {
      router.push('/sign-in');
      return;
    }

    if (!eventId) {
      setError('Invalid event ID');
      setLoading(false);
      return;
    }

    loadEventAndRoom();
  }, [user, eventId]);

  const loadEventAndRoom = async () => {
    try {
      const [eventResult, profileResult, adminResult] = await Promise.all([
        supabase.from('events').select('*').eq('id', eventId).single(),
        supabase.from('profiles').select('*').eq('id', user!.id).single(),
        supabase.from('event_admins').select('id').eq('user_id', user!.id).maybeSingle(),
      ]);

      if (eventResult.error) throw new Error('Event not found');
      if (profileResult.error) throw new Error('Profile not found');

      const eventData = eventResult.data;
      const profileData = profileResult.data;
      const isAdmin = !!adminResult.data;

      setEvent(eventData);
      setProfile(profileData);

      if (!eventData.is_live) {
        setError('This event is not currently live');
        setLoading(false);
        return;
      }

      const { data: roomData, error: roomError } = await supabase
        .from('video_rooms')
        .select('*')
        .eq('event_id', eventId)
        .eq('is_active', true)
        .maybeSingle();

      if (roomError || !roomData) {
        if (isAdmin && eventData.created_by === user!.id) {
          await createRoom();
        } else {
          setError('Room not available');
          setLoading(false);
          return;
        }
      } else {
        setRoom(roomData);
        setIsHost(roomData.host_id === user!.id && isAdmin);
        setLoading(false);
      }
    } catch (err: any) {
      console.error('Error loading room:', err);
      setError(err.message || 'Failed to load room');
      setLoading(false);
    }
  };

  const createRoom = async () => {
    try {
      const { data: roomData, error: roomError } = await supabase
        .from('video_rooms')
        .insert({
          event_id: eventId,
          host_id: user!.id,
          is_active: true,
        })
        .select()
        .single();

      if (roomError) throw roomError;

      setRoom(roomData);
      setIsHost(true);
      setLoading(false);
    } catch (err: any) {
      console.error('Error creating room:', err);
      setError('Failed to create room');
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-blue-500 animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Loading room...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-screen bg-gray-950 flex items-center justify-center">
        <Card className="bg-gray-900 border-gray-800 p-8 max-w-md">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2 text-center">Unable to Access Room</h2>
          <p className="text-gray-400 mb-6 text-center">{error}</p>
          <Button onClick={() => router.push('/events')} className="w-full">
            Return to Events
          </Button>
        </Card>
      </div>
    );
  }

  if (!event || !room || !profile) {
    return (
      <div className="h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-blue-500 animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Preparing room...</p>
        </div>
      </div>
    );
  }

  return (
    <VideoRoom
      roomId={room.id}
      eventId={eventId}
      event={{
        title: event.title,
        host_id: event.created_by,
      }}
      currentUser={{
        id: user!.id,
        name: profile.full_name || 'Unknown',
        avatar: profile.avatar_url,
      }}
      isHost={isHost}
    />
  );
}
