'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StorageImage } from '@/components/storage-image';
import { StorageAvatar } from '@/components/storage-avatar';
import { Calendar, Clock, MapPin, Users, Video, Play, LinkIcon, ArrowLeft, Radio, Square } from 'lucide-react';
import { format } from 'date-fns';
import Link from 'next/link';
import { useToast } from '@/hooks/use-toast';

interface EventDetail {
  id: string;
  title: string;
  description: string | null;
  start_time: string;
  end_time: string | null;
  event_type: 'virtual' | 'in-person' | 'hybrid';
  location: string | null;
  meeting_url: string | null;
  max_attendees: number | null;
  cover_image_url: string | null;
  created_by: string;
  is_live: boolean;
  attendee_count?: number;
  is_registered?: boolean;
  creator_name?: string;
  creator_avatar?: string;
}

export default function EventDetailPage() {
  const params = useParams();
  const eventId = params?.id as string;
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [creatorIsAdmin, setCreatorIsAdmin] = useState(false);
  const [registering, setRegistering] = useState(false);

  useEffect(() => {
    if (!user) {
      router.push('/sign-in');
      return;
    }

    if (eventId) {
      loadEvent();
      checkAdminStatus();
    }
  }, [user, eventId]);

  const loadEvent = async () => {
    try {
      const { data: eventData, error: eventError } = await supabase
        .from('events')
        .select('*')
        .eq('id', eventId)
        .single();

      if (eventError) throw eventError;

      const { data: profileData } = await supabase
        .from('profiles')
        .select('full_name, avatar_url')
        .eq('id', eventData.created_by)
        .single();

      const { count: attendeeCount } = await supabase
        .from('event_attendees')
        .select('*', { count: 'exact', head: true })
        .eq('event_id', eventId);

      const { data: registrationData } = await supabase
        .from('event_attendees')
        .select('id')
        .eq('event_id', eventId)
        .eq('user_id', user!.id)
        .maybeSingle();

      const { data: creatorAdminData } = await supabase
        .from('event_admins')
        .select('id')
        .eq('user_id', eventData.created_by)
        .maybeSingle();

      setEvent({
        ...eventData,
        attendee_count: attendeeCount || 0,
        is_registered: !!registrationData,
        creator_name: profileData?.full_name,
        creator_avatar: profileData?.avatar_url,
      });

      setCreatorIsAdmin(!!creatorAdminData);
      setLoading(false);
    } catch (error: any) {
      console.error('Error loading event:', error);
      toast({
        title: 'Error',
        description: 'Failed to load event details',
        variant: 'destructive',
      });
      setLoading(false);
    }
  };

  const checkAdminStatus = async () => {
    const { data } = await supabase
      .from('event_admins')
      .select('id')
      .eq('user_id', user!.id)
      .maybeSingle();

    setIsAdmin(!!data);
  };

  const registerForEvent = async () => {
    if (!event || registering) return;

    setRegistering(true);
    try {
      const { error } = await supabase
        .from('event_attendees')
        .insert({
          event_id: event.id,
          user_id: user!.id,
        });

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'You have registered for this event',
      });

      loadEvent();
    } catch (error: any) {
      console.error('Error registering:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to register for event',
        variant: 'destructive',
      });
    } finally {
      setRegistering(false);
    }
  };

  const copyEventLink = () => {
    const url = `${window.location.origin}/events/${eventId}`;
    navigator.clipboard.writeText(url);
    toast({
      title: 'Link Copied',
      description: 'Event link copied to clipboard',
    });
  };

  const startLive = async () => {
    if (!event || !isAdmin) return;

    try {
      const { error } = await supabase
        .from('events')
        .update({ is_live: true })
        .eq('id', event.id);

      if (error) throw error;

      router.push(`/events/${event.id}/live`);
    } catch (error: any) {
      console.error('Error starting live:', error);
      toast({
        title: 'Error',
        description: 'Failed to start live event',
        variant: 'destructive',
      });
    }
  };

  const endLive = async () => {
    if (!event || !isAdmin) return;

    try {
      const { error } = await supabase.rpc('end_live_event', {
        event_id: event.id,
      });

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Live event ended successfully',
      });

      loadEvent();
    } catch (error: any) {
      console.error('Error ending live:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to end live event',
        variant: 'destructive',
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-950 via-stone-950 to-gray-900 flex items-center justify-center">
        <div className="text-white">Loading...</div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-950 via-stone-950 to-gray-900 flex items-center justify-center">
        <Card className="bg-gray-800 border-gray-700 p-8">
          <p className="text-white mb-4">Event not found</p>
          <Button onClick={() => router.push('/events')}>Back to Events</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-stone-950 to-gray-900">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
        <Button
          variant="ghost"
          className="text-gray-400 hover:text-white mb-6"
          onClick={() => router.push('/events')}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Events
        </Button>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card className="bg-gray-800 border-gray-700 overflow-hidden">
              {event.cover_image_url ? (
                <div className="relative h-96 w-full">
                  <StorageImage
                    src={event.cover_image_url}
                    alt={event.title}
                    className="w-full h-full object-cover"
                  />
                  {event.is_live && (
                    <Badge variant="destructive" className="absolute top-4 right-4 animate-pulse">
                      <Radio className="h-3 w-3 mr-1" />
                      LIVE
                    </Badge>
                  )}
                </div>
              ) : (
                <div className="h-96 w-full bg-gradient-to-br from-yellow-500 via-orange-500 to-red-500 flex items-center justify-center relative">
                  <Calendar className="h-32 w-32 text-white opacity-50" />
                  {event.is_live && (
                    <Badge variant="destructive" className="absolute top-4 right-4 animate-pulse">
                      <Radio className="h-3 w-3 mr-1" />
                      LIVE
                    </Badge>
                  )}
                </div>
              )}

              <CardContent className="p-6 space-y-6">
                <div>
                  <h1 className="text-3xl font-bold text-white mb-4">{event.title}</h1>
                  {event.description && (
                    <p className="text-gray-300 leading-relaxed whitespace-pre-wrap">{event.description}</p>
                  )}
                </div>

                <div className="flex items-center gap-3 p-4 bg-gray-900 rounded-lg">
                  <StorageAvatar
                    src={event.creator_avatar}
                    fallback={event.creator_name?.[0]}
                    className="h-12 w-12"
                  />
                  <div>
                    <p className="text-sm text-gray-400">Hosted by</p>
                    <div className="flex items-center gap-2">
                      <p className="text-white font-medium">{event.creator_name || 'Unknown'}</p>
                      {creatorIsAdmin && (
                        <Badge className="bg-yellow-500 text-black text-xs px-2 py-0.5 border-0">
                          Admin
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="bg-gray-800 border-gray-700">
              <CardContent className="p-6 space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-gray-300">
                    <Calendar className="h-5 w-5 text-yellow-500 flex-shrink-0" />
                    <div>
                      <p className="text-xs text-gray-400">Date</p>
                      <p className="font-medium">{format(new Date(event.start_time), 'EEEE, MMMM dd, yyyy')}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-gray-300">
                    <Clock className="h-5 w-5 text-yellow-500 flex-shrink-0" />
                    <div>
                      <p className="text-xs text-gray-400">Time</p>
                      <p className="font-medium">
                        {format(new Date(event.start_time), 'h:mm a')}
                        {event.end_time && ` - ${format(new Date(event.end_time), 'h:mm a')}`}
                      </p>
                    </div>
                  </div>

                  {event.location && (
                    <div className="flex items-center gap-3 text-gray-300">
                      <MapPin className="h-5 w-5 text-yellow-500 flex-shrink-0" />
                      <div>
                        <p className="text-xs text-gray-400">Location</p>
                        <p className="font-medium">{event.location}</p>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-3 text-gray-300">
                    <Users className="h-5 w-5 text-yellow-500 flex-shrink-0" />
                    <div>
                      <p className="text-xs text-gray-400">Attendees</p>
                      <p className="font-medium">
                        {event.attendee_count} {event.is_live ? 'watching' : 'registered'}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2">
                    <Badge variant={event.event_type === 'virtual' ? 'default' : 'secondary'} className="w-full justify-center py-2">
                      {event.event_type === 'virtual' ? <Video className="h-4 w-4 mr-2" /> : <MapPin className="h-4 w-4 mr-2" />}
                      {event.event_type}
                    </Badge>
                  </div>
                </div>

                <div className="space-y-2 pt-4 border-t border-gray-700">
                  {event.is_live ? (
                    <>
                      <Link href={`/events/${event.id}/live`} className="block">
                        <Button className="w-full bg-red-600 hover:bg-red-700">
                          <Play className="h-4 w-4 mr-2" />
                          Join Live Event
                        </Button>
                      </Link>
                      {(() => {
                        console.log('Debug - event.created_by:', event.created_by);
                        console.log('Debug - user?.id:', user?.id);
                        console.log('Debug - isAdmin:', isAdmin);
                        console.log('Debug - Match:', event.created_by === user?.id);
                        return null;
                      })()}
                      {event.created_by === user?.id && isAdmin && (
                        <Button
                          className="w-full bg-gray-700 hover:bg-gray-600"
                          onClick={endLive}
                        >
                          <Square className="h-4 w-4 mr-2" />
                          End Live
                        </Button>
                      )}
                    </>
                  ) : (
                    <>
                      {event.created_by === user?.id && isAdmin && (
                        <Button className="w-full bg-red-600 hover:bg-red-700" onClick={startLive}>
                          <Video className="h-4 w-4 mr-2" />
                          Start Live Event
                        </Button>
                      )}
                      {event.created_by !== user?.id && (
                        <Button
                          className="w-full"
                          variant={event.is_registered ? 'outline' : 'default'}
                          onClick={registerForEvent}
                          disabled={event.is_registered || registering}
                        >
                          {registering ? 'Registering...' : event.is_registered ? 'Registered' : 'Register for Event'}
                        </Button>
                      )}
                    </>
                  )}
                  <Button variant="outline" className="w-full" onClick={copyEventLink}>
                    <LinkIcon className="h-4 w-4 mr-2" />
                    Share Event
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
