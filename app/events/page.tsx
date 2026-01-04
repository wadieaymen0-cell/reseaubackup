'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { useDatabase } from '@/lib/db-context';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { StorageAvatar } from '@/components/storage-avatar';
import { StorageImage } from '@/components/storage-image';
import { Calendar, Clock, MapPin, Users, Video, Radio, Plus, ArrowLeft, Link as LinkIcon, Play, Search, Filter, TrendingUp, Upload, X, Loader as Loader2 } from 'lucide-react';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { uploadToUserMedia } from '@/lib/storage';
import { notificationHelpers } from '@/lib/notifications';
import { useTranslation } from '@/lib/i18n';

interface Event {
  id: string;
  room_id: string;
  title: string;
  description: string | null;
  event_type: string;
  start_time: string;
  end_time: string;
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

export default function EventsPage() {
  const { user } = useAuth();
  const { profile } = useDatabase();
  const { toast } = useToast();
  const { t } = useTranslation();

  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [createEventOpen, setCreateEventOpen] = useState(false);
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'virtual' | 'in-person' | 'hybrid'>('all');
  const [sortBy, setSortBy] = useState<'soonest' | 'latest' | 'popular'>('soonest');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const [eventForm, setEventForm] = useState({
    title: '',
    description: '',
    event_type: 'virtual',
    start_date: '',
    start_time: '',
    end_date: '',
    end_time: '',
    location: '',
    meeting_url: '',
    max_attendees: '',
    cover_image: null as File | null
  });

  useEffect(() => {
    if (user) {
      checkAdminStatus();
      loadEvents();
      const cleanup = subscribeToUpdates();
      return () => cleanup();
    } else {
      setLoading(false);
    }
  }, [user]);

  const checkAdminStatus = async () => {
    try {
      const { data, error } = await supabase
        .from('event_admins')
        .select('is_super_admin')
        .eq('user_id', user!.id)
        .maybeSingle();

      if (error) {
        console.error('Error checking admin status:', error);
        return;
      }

      if (data) {
        setIsAdmin(true);
        setIsSuperAdmin(data.is_super_admin);
      }
    } catch (error) {
      console.error('Error in checkAdminStatus:', error);
    }
  };

  const subscribeToUpdates = () => {
    const channel = supabase
      .channel('events-changes')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'events'
      }, () => {
        loadEvents();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const loadEvents = async () => {
    try {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .gte('end_time', new Date().toISOString())
        .order('start_time', { ascending: true });

      if (error) throw error;

      if (data) {
        const eventsWithCounts = await Promise.all(
          data.map(async (event: any) => {
            const [countResult, registrationResult, creatorProfile] = await Promise.all([
              supabase
                .from('event_attendees')
                .select('*', { count: 'exact', head: true })
                .eq('event_id', event.id)
                .eq('status', 'registered'),
              supabase
                .from('event_attendees')
                .select('id')
                .eq('event_id', event.id)
                .eq('user_id', user!.id)
                .eq('status', 'registered')
                .maybeSingle(),
              supabase
                .from('profiles')
                .select('full_name, avatar_url')
                .eq('id', event.created_by)
                .maybeSingle()
            ]);

            return {
              ...event,
              attendee_count: countResult.count || 0,
              is_registered: !!registrationResult.data,
              creator_name: creatorProfile.data?.full_name || 'Unknown',
              creator_avatar: creatorProfile.data?.avatar_url || null
            };
          })
        );

        setEvents(eventsWithCounts);
      }
    } catch (error) {
      console.error('Error loading events:', error);
      toast({
        title: t('common.error'),
        description: t('events.failedToLoadEvents'),
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setEventForm({ ...eventForm, cover_image: file });
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setEventForm({ ...eventForm, cover_image: null });
    setPreviewImage(null);
  };

  const createEvent = async () => {
    if (!isAdmin) {
      toast({
        title: 'Access Denied',
        description: 'Only admins can create events',
        variant: 'destructive'
      });
      return;
    }

    if (!eventForm.title || !eventForm.start_date || !eventForm.start_time || !eventForm.end_date || !eventForm.end_time) {
      toast({
        title: 'Error',
        description: 'Please fill in all required fields',
        variant: 'destructive'
      });
      return;
    }

    const startDateTime = new Date(`${eventForm.start_date}T${eventForm.start_time}`);
    const endDateTime = new Date(`${eventForm.end_date}T${eventForm.end_time}`);

    if (startDateTime < new Date()) {
      toast({
        title: 'Error',
        description: 'Start time must be in the future',
        variant: 'destructive'
      });
      return;
    }

    if (startDateTime >= endDateTime) {
      toast({
        title: 'Error',
        description: 'End time must be after start time',
        variant: 'destructive'
      });
      return;
    }

    setCreatingEvent(true);

    try {
      let { data: userRoom } = await supabase
        .from('user_rooms')
        .select('id')
        .eq('user_id', user!.id)
        .maybeSingle();

      if (!userRoom) {
        const roomName = profile?.fullName ? `${profile.fullName}'s Room` : 'My Event Room';
        const { data: newRoom, error: createRoomError } = await supabase
          .from('user_rooms')
          .insert({
            user_id: user!.id,
            name: roomName,
            description: 'Welcome to my event space!'
          })
          .select('id')
          .single();

        if (createRoomError || !newRoom) {
          throw new Error('Unable to create your room');
        }

        userRoom = newRoom;
      }

      let coverImageUrl = null;
      if (eventForm.cover_image) {
        try {
          const fileName = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}-${eventForm.cover_image.name}`;
          const result = await uploadToUserMedia(eventForm.cover_image, user!.id, 'events', fileName, {
            compress: true,
          });
          coverImageUrl = result.url;
        } catch (error) {
          console.error('Error uploading cover image:', error);
        }
      }

      const { data: newEvent, error } = await supabase
        .from('events')
        .insert({
          room_id: userRoom.id,
          title: eventForm.title,
          description: eventForm.description || null,
          event_type: eventForm.event_type,
          start_time: startDateTime.toISOString(),
          end_time: endDateTime.toISOString(),
          location: eventForm.location || null,
          meeting_url: eventForm.meeting_url || null,
          max_attendees: eventForm.max_attendees ? parseInt(eventForm.max_attendees) : null,
          cover_image_url: coverImageUrl,
          created_by: user!.id
        })
        .select()
        .single();

      if (error) throw error;

      toast({
        title: t('common.success'),
        description: t('events.eventCreated')
      });

      if (profile?.fullName) {
        await notificationHelpers.eventCreated(
          user!.id,
          newEvent.id,
          newEvent.title,
          profile.fullName
        );
      }

      setEventForm({
        title: '',
        description: '',
        event_type: 'virtual',
        start_date: '',
        start_time: '',
        end_date: '',
        end_time: '',
        location: '',
        meeting_url: '',
        max_attendees: '',
        cover_image: null
      });
      setPreviewImage(null);
      setCreateEventOpen(false);
      await loadEvents();
    } catch (error: any) {
      console.error('Event creation error:', error);
      toast({
        title: t('common.error'),
        description: error.message || t('events.failedToCreate'),
        variant: 'destructive'
      });
    } finally {
      setCreatingEvent(false);
    }
  };

  const registerForEvent = async (eventId: string) => {
    const event = events.find(e => e.id === eventId);

    const { error } = await supabase.from('event_attendees').insert({
      event_id: eventId,
      user_id: user!.id,
      status: 'registered'
    });

    if (error) {
      toast({
        title: t('common.error'),
        description: t('events.failedToRegister'),
        variant: 'destructive'
      });
      return;
    }

    if (event && profile) {
      await notificationHelpers.eventRsvp(
        user!.id,
        event.created_by,
        eventId,
        profile.fullName,
        event.title
      );
    }

    toast({
      title: t('common.success'),
      description: t('events.registeredForEvent')
    });
  };

  const copyEventLink = async (eventId: string) => {
    const { copyLinkToClipboard, getCopySuccessMessage } = await import('@/lib/copy-link');

    const success = await copyLinkToClipboard({
      type: 'event',
      id: eventId,
    });

    if (success) {
      toast({
        title: 'Link copied!',
        description: getCopySuccessMessage('event'),
      });
    } else {
      toast({
        title: 'Error',
        description: 'Failed to copy link',
        variant: 'destructive',
      });
    }
  };

  const startLive = async (eventId: string) => {
    console.log('[START LIVE] Function called with eventId:', eventId);
    console.log('[START LIVE] isAdmin:', isAdmin);

    if (!isAdmin) {
      console.error('[START LIVE] Access denied - user is not admin');
      toast({
        title: 'Access Denied',
        description: 'Only admins can start live events',
        variant: 'destructive'
      });
      return;
    }

    try {
      console.log('[START LIVE] Calling start_live_event RPC...');
      const result = await supabase.rpc('start_live_event', { event_id: eventId });
      console.log('[START LIVE] RPC result:', result);

      if (result.error) {
        throw result.error;
      }

      console.log('[START LIVE] Event marked as live, sending notifications...');

      toast({
        title: t('events.liveStarted'),
        description: t('events.liveStartedDesc')
      });

      const event = events.find(e => e.id === eventId);
      if (event && profile?.fullName) {
        console.log('[START LIVE] Sending notification...');
        await notificationHelpers.eventLiveStarted(
          user!.id,
          eventId,
          event.title,
          profile.fullName
        );
        console.log('[START LIVE] Notification sent');
      }

      const liveUrl = `/events/${eventId}/live`;
      console.log('[START LIVE] ✅ SUCCESS! Redirecting to:', liveUrl);
      window.location.href = liveUrl;
    } catch (error: any) {
      console.error('Error starting live event:', error);
      toast({
        title: t('common.error'),
        description: error.message || t('events.failedToStartLive'),
        variant: 'destructive'
      });
    }
  };

  const filteredAndSortedEvents = events
    .filter(event => {
      const matchesSearch = event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.description?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesType = filterType === 'all' || event.event_type === filterType;
      return matchesSearch && matchesType;
    })
    .sort((a, b) => {
      if (sortBy === 'soonest') {
        return new Date(a.start_time).getTime() - new Date(b.start_time).getTime();
      } else if (sortBy === 'latest') {
        return new Date(b.start_time).getTime() - new Date(a.start_time).getTime();
      } else {
        return (b.attendee_count || 0) - (a.attendee_count || 0);
      }
    });

  const liveEvents = filteredAndSortedEvents.filter(e => e.is_live);
  const upcomingEvents = filteredAndSortedEvents.filter(e => !e.is_live);
  const myEvents = filteredAndSortedEvents.filter(e => e.created_by === user?.id);

  if (!user || !profile) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-950 via-stone-950 to-gray-900 flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-amber-500 mx-auto" />
          <p className="text-gray-400 text-sm">Loading events...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-stone-950 to-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <Link href="/feed">
            <Button variant="ghost" className="mb-4 -ml-2">
              <ArrowLeft className="h-4 w-4 mr-2" />
              {t('common.backToHome')}
            </Button>
          </Link>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-100 mb-2">{t('events.title')}</h1>
              <p className="text-gray-400">{t('events.discoverAndHost')}</p>
            </div>
            {isAdmin ? (
              <Button onClick={() => setCreateEventOpen(true)} size="lg" className="bg-yellow-500 hover:bg-yellow-600 text-black font-semibold">
                <Plus className="h-5 w-5 mr-2" />
                {t('events.create')}
              </Button>
            ) : (
              <div className="text-gray-400 text-sm text-center sm:text-right">
                Only admins can create events
              </div>
            )}
          </div>
        </div>

        <div className="mb-6 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search events..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-gray-800 border-gray-700"
              />
            </div>
            <Select value={filterType} onValueChange={(v: any) => setFilterType(v)}>
              <SelectTrigger className="w-full sm:w-[180px] bg-gray-800 border-gray-700">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="virtual">Online</SelectItem>
                <SelectItem value="in-person">In-Person</SelectItem>
                <SelectItem value="hybrid">Hybrid</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
              <SelectTrigger className="w-full sm:w-[180px] bg-gray-800 border-gray-700">
                <TrendingUp className="h-4 w-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="soonest">Soonest</SelectItem>
                <SelectItem value="latest">Latest</SelectItem>
                <SelectItem value="popular">Most Popular</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Tabs defaultValue="discover" className="space-y-6">
          <TabsList className="bg-gray-800">
            <TabsTrigger value="discover">
              <Calendar className="h-4 w-4 mr-2" />
              Discover
            </TabsTrigger>
            <TabsTrigger value="live">
              <Radio className="h-4 w-4 mr-2" />
              Live Now
              {liveEvents.length > 0 && (
                <Badge variant="destructive" className="ml-2">{liveEvents.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="my-events">
              <Users className="h-4 w-4 mr-2" />
              My Events
            </TabsTrigger>
          </TabsList>

          <TabsContent value="discover" className="space-y-6">
            {loading ? (
              <div className="flex justify-center py-16">
                <Loader2 className="h-12 w-12 animate-spin text-yellow-500" />
              </div>
            ) : upcomingEvents.length === 0 ? (
              <Card className="bg-gray-800 border-gray-700">
                <CardContent className="py-16 text-center">
                  <Calendar className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-100 mb-2">No upcoming events</h3>
                  <p className="text-gray-400 mb-4">Try adjusting your search or filters</p>
                  <Button onClick={() => setCreateEventOpen(true)} className="bg-yellow-500 hover:bg-yellow-600 text-black">
                    <Plus className="h-4 w-4 mr-2" />
                    Create Event
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {upcomingEvents.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    onRegister={registerForEvent}
                    onCopyLink={copyEventLink}
                    onStartLive={event.created_by === user?.id && isAdmin ? startLive : undefined}
                    currentUserId={user?.id}
                    isAdmin={isAdmin}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="live" className="space-y-6">
            {liveEvents.length === 0 ? (
              <Card className="bg-gray-800 border-gray-700">
                <CardContent className="py-16 text-center">
                  <Radio className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-100 mb-2">No live events right now</h3>
                  <p className="text-gray-400">Check back later or create your own!</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {liveEvents.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    isLive
                    onCopyLink={copyEventLink}
                    currentUserId={user?.id}
                    isAdmin={isAdmin}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="my-events" className="space-y-6">
            {myEvents.length === 0 ? (
              <Card className="bg-gray-800 border-gray-700">
                <CardContent className="py-16 text-center">
                  <Plus className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-100 mb-2">You haven't created any events yet</h3>
                  <p className="text-gray-400 mb-4">Create your first event to get started</p>
                  <Button onClick={() => setCreateEventOpen(true)} className="bg-yellow-500 hover:bg-yellow-600 text-black">
                    <Plus className="h-4 w-4 mr-2" />
                    Create Event
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {myEvents.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    onRegister={registerForEvent}
                    onCopyLink={copyEventLink}
                    onStartLive={!event.is_live && isAdmin ? startLive : undefined}
                    currentUserId={user?.id}
                    isOwner
                    isAdmin={isAdmin}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

        <Dialog open={createEventOpen} onOpenChange={setCreateEventOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-gray-800 border-gray-700">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-gray-100">Create New Event</DialogTitle>
              <DialogDescription className="text-gray-400">
                Fill in the details to create your event
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label className="text-gray-200">Event Title *</Label>
                <Input
                  value={eventForm.title}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                  placeholder="Enter event title"
                  className="bg-gray-700 border-gray-600 text-white"
                />
              </div>
              <div>
                <Label className="text-gray-200">Description *</Label>
                <Textarea
                  value={eventForm.description}
                  onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                  placeholder="Describe your event"
                  rows={4}
                  className="bg-gray-700 border-gray-600 text-white"
                />
              </div>
              <div>
                <Label className="text-gray-200">Event Type *</Label>
                <Select value={eventForm.event_type} onValueChange={(v) => setEventForm({ ...eventForm, event_type: v })}>
                  <SelectTrigger className="bg-gray-700 border-gray-600 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="virtual">Online Event</SelectItem>
                    <SelectItem value="in-person">In-Person Event</SelectItem>
                    <SelectItem value="hybrid">Hybrid Event</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-gray-200">Start Date *</Label>
                  <Input
                    type="date"
                    value={eventForm.start_date}
                    onChange={(e) => setEventForm({ ...eventForm, start_date: e.target.value })}
                    min={new Date().toISOString().split('T')[0]}
                    className="bg-gray-700 border-gray-600 text-white"
                  />
                </div>
                <div>
                  <Label className="text-gray-200">Start Time *</Label>
                  <Input
                    type="time"
                    value={eventForm.start_time}
                    onChange={(e) => setEventForm({ ...eventForm, start_time: e.target.value })}
                    className="bg-gray-700 border-gray-600 text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-gray-200">End Date *</Label>
                  <Input
                    type="date"
                    value={eventForm.end_date}
                    onChange={(e) => setEventForm({ ...eventForm, end_date: e.target.value })}
                    min={eventForm.start_date || new Date().toISOString().split('T')[0]}
                    className="bg-gray-700 border-gray-600 text-white"
                  />
                </div>
                <div>
                  <Label className="text-gray-200">End Time *</Label>
                  <Input
                    type="time"
                    value={eventForm.end_time}
                    onChange={(e) => setEventForm({ ...eventForm, end_time: e.target.value })}
                    className="bg-gray-700 border-gray-600 text-white"
                  />
                </div>
              </div>
              {eventForm.event_type !== 'virtual' && (
                <div>
                  <Label className="text-gray-200">Location</Label>
                  <Input
                    value={eventForm.location}
                    onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
                    placeholder="Event location or online link"
                    className="bg-gray-700 border-gray-600 text-white"
                  />
                </div>
              )}
              <div>
                <Label className="text-gray-200">Max Participants (Optional)</Label>
                <Input
                  type="number"
                  value={eventForm.max_attendees}
                  onChange={(e) => setEventForm({ ...eventForm, max_attendees: e.target.value })}
                  placeholder="Leave blank for unlimited"
                  className="bg-gray-700 border-gray-600 text-white"
                />
              </div>
              <div>
                <Label className="text-gray-200">Cover Image (Optional)</Label>
                {previewImage ? (
                  <div className="relative mt-2">
                    <Image src={previewImage} alt="Preview" width={800} height={192} className="w-full h-48 object-cover rounded-lg" />
                    <Button
                      size="icon"
                      variant="destructive"
                      className="absolute top-2 right-2"
                      onClick={removeImage}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="mt-2">
                    <input
                      type="file"
                      id="cover-image"
                      className="hidden"
                      accept="image/*"
                      onChange={handleImageSelect}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full bg-gray-700 border-gray-600 text-white hover:bg-gray-600"
                      onClick={() => document.getElementById('cover-image')?.click()}
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      Upload Cover Image
                    </Button>
                  </div>
                )}
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setCreateEventOpen(false)} className="bg-gray-700 border-gray-600 text-white hover:bg-gray-600">
                Cancel
              </Button>
              <Button onClick={createEvent} disabled={creatingEvent} className="bg-yellow-500 hover:bg-yellow-600 text-black font-semibold">
                {creatingEvent ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Event
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

interface EventCardProps {
  event: Event;
  isLive?: boolean;
  isOwner?: boolean;
  currentUserId?: string;
  isAdmin?: boolean;
  onRegister?: (eventId: string) => void;
  onCopyLink: (eventId: string) => void;
  onStartLive?: (eventId: string) => void;
}

function EventCard({ event, isLive, isOwner, currentUserId, isAdmin, onRegister, onCopyLink, onStartLive }: EventCardProps) {
  const router = useRouter();
  const [creatorIsAdmin, setCreatorIsAdmin] = useState(false);

  useEffect(() => {
    const checkCreatorAdmin = async () => {
      const { data } = await supabase
        .from('event_admins')
        .select('id')
        .eq('user_id', event.created_by)
        .maybeSingle();

      setCreatorIsAdmin(!!data);
    };

    checkCreatorAdmin();
  }, [event.created_by]);

  const handleCardClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button') || (e.target as HTMLElement).closest('a')) {
      return;
    }
    router.push(`/events/${event.id}`);
  };

  return (
    <Card
      className={`bg-gray-800 border-gray-700 hover:scale-105 hover:shadow-2xl transition-all duration-300 cursor-pointer overflow-hidden ${isLive ? 'border-red-500 border-2' : ''}`}
      onClick={handleCardClick}
    >
      {event.cover_image_url ? (
        <div className="relative h-48 w-full overflow-hidden">
          <StorageImage
            src={event.cover_image_url}
            alt={event.title}
            className="w-full h-full object-cover"
          />
        </div>
      ) : (
        <div className="h-48 w-full bg-gradient-to-br from-yellow-500 via-orange-500 to-red-500 flex items-center justify-center">
          <Calendar className="h-16 w-16 text-white opacity-50" />
        </div>
      )}
      <CardContent className="p-6 space-y-4">
        {isLive && (
          <Badge variant="destructive" className="animate-pulse">
            <Radio className="h-3 w-3 mr-1" />
            LIVE
          </Badge>
        )}
        <div>
          <h3 className="text-xl font-bold text-gray-100 mb-2 line-clamp-2">{event.title}</h3>
          {event.description && (
            <p className="text-sm text-gray-400 line-clamp-2">{event.description}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <StorageAvatar
            src={event.creator_avatar}
            fallback={event.creator_name?.[0]}
            className="h-8 w-8"
          />
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-400 capitalize">{event.creator_name || 'Unknown'}</span>
            {creatorIsAdmin && (
              <Badge className="bg-yellow-500 text-black text-xs px-2 py-0.5 border-0">
                Admin
              </Badge>
            )}
          </div>
        </div>

        <div className="space-y-2 text-sm text-gray-400">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 flex-shrink-0" />
            <span className="truncate">{format(new Date(event.start_time), 'MMM dd, yyyy')}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 flex-shrink-0" />
            <span className="truncate">{format(new Date(event.start_time), 'h:mm a')}</span>
          </div>
          {event.location && (
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 flex-shrink-0" />
              <span className="truncate">{event.location}</span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 flex-shrink-0" />
            <span>{event.attendee_count || 0} {isLive ? 'watching' : 'going'}</span>
          </div>
        </div>

        <Badge variant={event.event_type === 'virtual' ? 'default' : 'secondary'}>
          {event.event_type === 'virtual' ? <Video className="h-3 w-3 mr-1" /> : <MapPin className="h-3 w-3 mr-1" />}
          {event.event_type}
        </Badge>

        <div className="flex gap-2 pt-2">
          {isLive ? (
            <Link href={`/events/${event.id}/live`} className="flex-1">
              <Button
                className="w-full bg-red-600 hover:bg-red-700"
                size="sm"
              >
                <Play className="h-4 w-4 mr-2" />
                Join Live
              </Button>
            </Link>
          ) : (
            <>
              {onStartLive && isOwner && (
                <Button className="flex-1 bg-red-600 hover:bg-red-700" size="sm" onClick={() => onStartLive(event.id)}>
                  <Video className="h-4 w-4 mr-2" />
                  Start Live
                </Button>
              )}
              {onRegister && !isOwner && (
                <Button
                  className="flex-1"
                  variant={event.is_registered ? 'outline' : 'default'}
                  onClick={() => onRegister(event.id)}
                  disabled={event.is_registered}
                  size="sm"
                >
                  {event.is_registered ? 'Registered' : 'RSVP'}
                </Button>
              )}
            </>
          )}
          <Button variant="outline" size="icon" onClick={() => onCopyLink(event.id)} className="flex-shrink-0">
            <LinkIcon className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
