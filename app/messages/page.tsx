"use client";

import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useAuth } from '@/lib/auth-context';
import { useDatabase } from '@/lib/db-context';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { StorageAvatar } from '@/components/storage-avatar';
import { StorageImage } from '@/components/storage-image';
import { StorageVideo } from '@/components/storage-video';
import { AudioPlayer } from '@/components/audio-player';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Send, ArrowLeft, Home, Trash2, Image as ImageIcon, Play, Mic, X, Volume2, Link as LinkIcon, MoreVertical, User, Images, Search, Ban, Loader2 } from 'lucide-react';
import { parseStorageReference } from '@/lib/storage-helpers';
import { deleteFile } from '@/lib/storage';
import { supabase } from '@/lib/supabase';
import { formatDistanceToNow } from 'date-fns';
import { createNotification } from '@/lib/notifications';
import { decodeHtmlEntities } from '@/lib/sanitize';
import { useToast } from '@/hooks/use-toast';
import { LinkifyText } from '@/components/linkify-text';
import { MediaMessageComposer } from '@/components/media-message-composer';
import { uploadToUserMedia } from '@/lib/storage';
import { useTranslation } from '@/lib/i18n';

interface Profile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  stage: string | null;
}

interface Conversation {
  id: string;
  participant_1_id: string;
  participant_2_id: string;
  created_at: string;
  updated_at: string;
  participant_1?: Profile;
  participant_2?: Profile;
  last_message?: Message;
  unread_count?: number;
}

interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string | null;
  read: boolean;
  created_at: string;
  sender?: Profile;
  media_type?: string;
  media_url?: string;
}

export default function Messages() {
  const router = useRouter();
  const { user } = useAuth();
  const { profile } = useDatabase();
  const { toast } = useToast();
  const { t } = useTranslation();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [showMobileChat, setShowMobileChat] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [messageToDelete, setMessageToDelete] = useState<Message | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteConversationDialogOpen, setDeleteConversationDialogOpen] = useState(false);
  const [blockUserDialogOpen, setBlockUserDialogOpen] = useState(false);
  const messageChannelRef = useRef<any>(null);

  useEffect(() => {
    if (!user) {
      router.push('/sign-in');
      return;
    }

    loadConversations();
    setupConversationsRealtimeSubscription();
  }, [user, router]);

  const loadConversations = async () => {
    try {
      setLoading(true);
      
      // Add timeout to prevent hanging
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Conversations loading timeout')), 8000);
      });

      const queryPromise = supabase
        .from('conversations')
        .select(`
          *,
          participant_1:profiles!conversations_participant_1_id_fkey(id, full_name, avatar_url, stage),
          participant_2:profiles!conversations_participant_2_id_fkey(id, full_name, avatar_url, stage)
        `)
        .or(`participant_1_id.eq.${user!.id},participant_2_id.eq.${user!.id}`)
        .order('updated_at', { ascending: false });

      const { data, error } = await Promise.race([queryPromise, timeoutPromise]) as any;

      if (error) throw error;

      const conversationsWithUnread = await Promise.all(
        (data || []).map(async (conv: any) => {
          const { count } = await supabase
            .from('messages')
            .select('*', { count: 'exact', head: true })
            .eq('conversation_id', conv.id)
            .eq('read', false)
            .neq('sender_id', user!.id);

          const { data: lastMsg } = await supabase
            .from('messages')
            .select('*')
            .eq('conversation_id', conv.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          return {
            ...conv,
            unread_count: count || 0,
            last_message: lastMsg,
          };
        })
      );

      setConversations(conversationsWithUnread);
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  const setupConversationsRealtimeSubscription = () => {
    const conversationsChannel = supabase
      .channel('conversations-list-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'conversations' },
        () => {
          loadConversations();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(conversationsChannel);
    };
  };

  const setupMessagesRealtimeSubscription = (conversationId: string) => {
    if (messageChannelRef.current) {
      supabase.removeChannel(messageChannelRef.current);
    }

    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        async (payload) => {
          const newMessage = payload.new as Message;

          if (newMessage.sender_id !== user!.id) {
            const { data: senderProfile } = await supabase
              .from('profiles')
              .select('id, full_name, avatar_url, stage')
              .eq('id', newMessage.sender_id)
              .maybeSingle();

            const messageWithSender = {
              ...newMessage,
              sender: senderProfile || undefined,
            };

            setMessages((prev) => {
              const exists = prev.some(msg => msg.id === newMessage.id);
              if (exists) return prev;
              return [...prev, messageWithSender];
            });

            setTimeout(() => scrollToBottom(), 100);

            await supabase
              .from('messages')
              .update({ read: true })
              .eq('id', newMessage.id)
              .eq('conversation_id', conversationId);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const deletedMessageId = payload.old.id;
          setMessages((prev) => prev.filter(msg => msg.id !== deletedMessageId));
        }
      )
      .subscribe();

    messageChannelRef.current = channel;
  };

  const loadMessages = async (conversationId: string) => {
    try {
      console.log('Loading messages for conversation:', conversationId);
      const { data, error } = await supabase
        .from('messages')
        .select(`
          *,
          sender:profiles!messages_sender_id_fkey(id, full_name, avatar_url)
        `)
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Error querying messages:', error);
        throw error;
      }

      console.log('Loaded messages:', data?.length || 0, data);
      setMessages(data || []);

      await supabase
        .from('messages')
        .update({ read: true })
        .eq('conversation_id', conversationId)
        .neq('sender_id', user!.id);

      setTimeout(() => scrollToBottom(), 100);
    } catch (error) {
      console.error('Error loading messages:', error);
      toast({
        title: 'Error',
        description: 'Failed to load messages',
        variant: 'destructive',
      });
    }
  };

  const sendMessage = async (content: string) => {
    if (!content.trim() || !selectedConversation || sending) return;

    const trimmedContent = content.trim();

    // Create optimistic message
    const optimisticMessage: Message = {
      id: `temp-${Date.now()}`,
      conversation_id: selectedConversation.id,
      sender_id: user!.id,
      content: trimmedContent,
      media_type: 'text',
      read: false,
      created_at: new Date().toISOString(),
      sender: profile ? {
        id: user!.id,
        full_name: profile.fullName,
        avatar_url: profile.profilePhotoUrl || null,
        stage: profile.businessStage || null,
      } : undefined,
    };

    // Add optimistic message immediately
    setMessages(prev => [...prev, optimisticMessage]);
    setTimeout(() => scrollToBottom(), 0);

    try {
      setSending(true);
      const { data, error } = await supabase
        .from('messages')
        .insert({
          conversation_id: selectedConversation.id,
          sender_id: user!.id,
          content: trimmedContent,
          media_type: 'text',
          read: false,
        })
        .select()
        .single();

      if (error) throw error;

      // Replace optimistic message with real one
      setMessages(prev =>
        prev.map(msg => msg.id === optimisticMessage.id ? { ...data, sender: optimisticMessage.sender } : msg)
      );

      await supabase
        .from('conversations')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', selectedConversation.id);

      const otherUser = getOtherParticipant(selectedConversation);
      if (otherUser && profile) {
        await createNotification({
          userId: otherUser.id,
          actorId: user!.id,
          type: 'message',
          content: `${profile.fullName}: ${trimmedContent}`,
          entityType: 'message',
          entityId: selectedConversation.id,
        });
      }
    } catch (error) {
      console.error('Error sending message:', error);
      // Remove optimistic message on error
      setMessages(prev => prev.filter(msg => msg.id !== optimisticMessage.id));
      toast({
        title: 'Error',
        description: 'Failed to send message',
        variant: 'destructive',
      });
    } finally {
      setSending(false);
    }
  };

  const sendMediaMessage = async (mediaUrl: string, mediaType: 'image' | 'video' | 'audio') => {
    if (!selectedConversation || sending) return;

    // Create optimistic message
    const optimisticMessage: Message = {
      id: `temp-${Date.now()}`,
      conversation_id: selectedConversation.id,
      sender_id: user!.id,
      content: null as any,
      media_url: mediaUrl,
      media_type: mediaType,
      read: false,
      created_at: new Date().toISOString(),
      sender: profile ? {
        id: user!.id,
        full_name: profile.fullName,
        avatar_url: profile.profilePhotoUrl || null,
        stage: profile.businessStage || null,
      } : undefined,
    };

    // Add optimistic message immediately
    setMessages(prev => [...prev, optimisticMessage]);
    setTimeout(() => scrollToBottom(), 0);

    try {
      setSending(true);
      const { data, error } = await supabase
        .from('messages')
        .insert({
          conversation_id: selectedConversation.id,
          sender_id: user!.id,
          content: null,
          media_url: mediaUrl,
          media_type: mediaType,
          read: false,
        })
        .select()
        .single();

      if (error) throw error;

      // Replace optimistic message with real one
      setMessages(prev =>
        prev.map(msg => msg.id === optimisticMessage.id ? { ...data, sender: optimisticMessage.sender } : msg)
      );

      await supabase
        .from('conversations')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', selectedConversation.id);

      const otherUser = getOtherParticipant(selectedConversation);
      if (otherUser && profile) {
        const mediaTypeLabel =
          mediaType === 'image' ? '📷 Image' : mediaType === 'video' ? '🎥 Video' : '🎵 Audio';
        await createNotification({
          userId: otherUser.id,
          actorId: user!.id,
          type: 'message',
          content: `${profile.fullName} sent ${mediaTypeLabel}`,
          entityType: 'message',
          entityId: selectedConversation.id,
        });
      }
    } catch (error) {
      console.error('Error sending media message:', error);
      // Remove optimistic message on error
      setMessages(prev => prev.filter(msg => msg.id !== optimisticMessage.id));
      toast({
        title: 'Error',
        description: 'Failed to send media',
        variant: 'destructive',
      });
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async () => {
    if (!messageToDelete || deleting) return;

    // Check if user is the sender
    if (messageToDelete.sender_id !== user!.id) {
      toast({
        title: 'Error',
        description: 'You can only delete your own messages',
        variant: 'destructive',
      });
      setDeleteDialogOpen(false);
      setMessageToDelete(null);
      return;
    }

    setDeleting(true);

    try {
      // Delete media file from storage if it exists
      if (messageToDelete.media_url && messageToDelete.media_type && messageToDelete.media_type !== 'text') {
        try {
          const parsed = parseStorageReference(messageToDelete.media_url);
          
          if (parsed) {
            // Determine the correct bucket based on media type
            let bucket = parsed.bucket;
            let path = parsed.path;
            
            // Handle different storage bucket names mentioned by user
            if (messageToDelete.media_type === 'audio') {
              // Try audio-messages bucket first, then fallback to user-media
              try {
                await deleteFile('audio-messages', path);
              } catch {
                // Fallback to user-media bucket if audio-messages doesn't exist
                if (bucket === 'user-media') {
                  await deleteFile('user-media', path);
                }
              }
            } else if (messageToDelete.media_type === 'image') {
              // Try message-images bucket first, then fallback to user-media
              try {
                await deleteFile('message-images', path);
              } catch {
                // Fallback to user-media bucket if message-images doesn't exist
                if (bucket === 'user-media') {
                  await deleteFile('user-media', path);
                }
              }
            } else if (messageToDelete.media_type === 'video') {
              // Try message-videos bucket first, then fallback to user-media
              try {
                await deleteFile('message-videos', path);
              } catch {
                // Fallback to user-media bucket if message-videos doesn't exist
                if (bucket === 'user-media') {
                  await deleteFile('user-media', path);
                }
              }
            } else if (bucket === 'user-media') {
              // For other media types, use user-media bucket
              // Verify the path belongs to the current user
              if (path.startsWith(`${user!.id}/`)) {
                await deleteFile('user-media', path);
              }
            }
          }
        } catch (storageError) {
          console.error('Error deleting media file:', storageError);
          // Continue with message deletion even if storage deletion fails
        }
      }

      // Delete the message from database
      const { error } = await supabase
        .from('messages')
        .delete()
        .eq('id', messageToDelete.id)
        .eq('sender_id', user!.id); // Double check sender_id

      if (error) throw error;

      // Remove from local state immediately
      setMessages((prev) => prev.filter(msg => msg.id !== messageToDelete.id));

      toast({
        title: 'Message deleted',
        description: 'The message has been removed',
      });
    } catch (error) {
      console.error('Error deleting message:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete message',
        variant: 'destructive',
      });
    } finally {
      setDeleting(false);
      setDeleteDialogOpen(false);
      setMessageToDelete(null);
    }
  };

  const handleDeleteConversation = async () => {
    if (!selectedConversation) return;

    try {
      await supabase
        .from('messages')
        .delete()
        .eq('conversation_id', selectedConversation.id);

      await supabase
        .from('conversations')
        .delete()
        .eq('id', selectedConversation.id);

      setSelectedConversation(null);
      setShowMobileChat(false);
      loadConversations();
      toast({
        title: 'Conversation deleted',
        description: 'The conversation has been removed',
      });
    } catch (error) {
      console.error('Error deleting conversation:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete conversation',
        variant: 'destructive',
      });
    } finally {
      setDeleteConversationDialogOpen(false);
    }
  };

  const handleBlockUser = async () => {
    if (!selectedConversation) return;

    const otherUser = getOtherParticipant(selectedConversation);
    if (!otherUser) return;

    try {
      await supabase
        .from('blocked_users')
        .insert({
          blocker_id: user!.id,
          blocked_id: otherUser.id,
        });

      toast({
        title: 'User blocked',
        description: `${otherUser.full_name} has been blocked`,
      });

      setSelectedConversation(null);
      setShowMobileChat(false);
      loadConversations();
    } catch (error) {
      console.error('Error blocking user:', error);
      toast({
        title: 'Error',
        description: 'Failed to block user',
        variant: 'destructive',
      });
    } finally {
      setBlockUserDialogOpen(false);
    }
  };


  const getOtherParticipant = (conversation: Conversation): Profile | null => {
    if (!conversation.participant_1 || !conversation.participant_2) return null;
    return conversation.participant_1_id === user!.id
      ? conversation.participant_2
      : conversation.participant_1;
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const formatLastMessagePreview = (message: Message) => {
    if (message.media_type === 'image') return '📷 Image';
    if (message.media_type === 'video') return '🎥 Video';
    if (message.media_type === 'audio') return '🎵 Audio';
    return decodeHtmlEntities(message.content || '');
  };

  const handleSelectConversation = (conversation: Conversation) => {
    setSelectedConversation(conversation);
    setShowMobileChat(true);
    loadMessages(conversation.id);
  };

  const handleBackToList = () => {
    setShowMobileChat(false);
    setSelectedConversation(null);
  };

  useEffect(() => {
    if (selectedConversation) {
      loadMessages(selectedConversation.id);
      setupMessagesRealtimeSubscription(selectedConversation.id);
    }

    return () => {
      if (messageChannelRef.current) {
        supabase.removeChannel(messageChannelRef.current);
        messageChannelRef.current = null;
      }
    };
  }, [selectedConversation]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedConversation) {
          handleBackToList();
        } else {
          router.push('/feed');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedConversation, router]);

  if (!user || !profile) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-gray-950">
        <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
      </div>
    );
  }

  return (
    <>
      {/* Full screen container - no scrolling - Mobile responsive */}
      <div className="fixed inset-0 bg-gray-950 flex flex-col lg:pt-0 safe-area-inset">
        {/* Mobile: Single panel (list OR chat) */}
        {/* Desktop: Split panel (list AND chat) */}
        <div className="flex-1 flex overflow-hidden">
          {/* Conversation List - Always visible on desktop, conditionally on mobile */}
          <div className={`
            ${showMobileChat ? 'hidden' : 'flex'}
            lg:flex
            w-full lg:w-[30%]
            flex-col
            border-r border-gray-800
            bg-gray-900
          `}>
            {/* List Header */}
            <div className="flex-shrink-0 px-4 py-4 border-b border-gray-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => router.push('/feed')}
                    className="text-gray-400 hover:text-gray-100 min-w-[44px] min-h-[44px]"
                    aria-label="Back to feed"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </Button>
                  <h1 className="text-xl font-bold text-white">{t('navigation.messages')}</h1>
                </div>
              </div>
            </div>

            {/* Conversations List */}
            <ScrollArea className="flex-1">
              {loading ? (
                <div className="p-4 space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex gap-3 p-3 animate-pulse">
                      <div className="h-12 w-12 bg-gray-700 rounded-full flex-shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-gray-700 rounded w-3/4" />
                        <div className="h-3 bg-gray-700 rounded w-full" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : conversations.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
                  <div className="text-5xl mb-4">💬</div>
                  <h3 className="font-semibold text-gray-100 mb-2">{t('messages.noConversations')}</h3>
                  <p className="text-sm text-gray-400">
                    {t('messages.startConversation')}
                  </p>
                </div>
              ) : (
                <div className="p-2 space-y-1">
                  {conversations.map((conversation) => {
                    const otherUser = getOtherParticipant(conversation);
                    if (!otherUser) return null;

                    return (
                      <button
                        key={conversation.id}
                        onClick={() => handleSelectConversation(conversation)}
                        className={`w-full flex items-start gap-3 p-3 rounded-lg transition-colors text-left
                          ${selectedConversation?.id === conversation.id
                            ? 'bg-gray-800 border border-gray-700'
                            : 'hover:bg-gray-800/50'
                          }`}
                      >
                        <StorageAvatar
                          src={otherUser.avatar_url}
                          fallback={otherUser.full_name.substring(0, 2).toUpperCase()}
                          className="h-12 w-12 flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <h3 className="font-semibold text-white truncate">
                              {otherUser.full_name}
                            </h3>
                            {conversation.unread_count! > 0 && (
                              <Badge className="ml-2 bg-amber-500 text-xs">
                                {conversation.unread_count}
                              </Badge>
                            )}
                          </div>
                          {conversation.last_message && (
                            <p className="text-sm text-gray-400 truncate">
                              {formatLastMessagePreview(conversation.last_message)}
                            </p>
                          )}
                          {conversation.updated_at && (
                            <p className="text-xs text-gray-500 mt-1">
                              {formatDistanceToNow(new Date(conversation.updated_at), { addSuffix: true })}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </div>

          {/* Chat Area - Always visible on desktop, conditionally on mobile */}
          <div className={`
            ${showMobileChat ? 'flex' : 'hidden'}
            lg:flex
            flex-1
            flex-col
            bg-gray-950
          `}>
            {!selectedConversation ? (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center">
                  <div className="text-6xl mb-4">💬</div>
                  <h3 className="text-lg font-semibold text-gray-100 mb-2">{t('messages.selectConversation')}</h3>
                  <p className="text-gray-400">{t('messages.chooseConversation')}</p>
                </div>
              </div>
            ) : (
              <>
                {/* Chat Header - Responsive for mobile */}
                <div className="flex-shrink-0 px-3 sm:px-4 py-2 sm:py-3 border-b border-gray-800 bg-gray-900">
                  <div className="flex items-center justify-between gap-2 sm:gap-3">
                    <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={handleBackToList}
                        className="text-gray-400 hover:text-gray-100 min-w-[44px] min-h-[44px] flex-shrink-0 touch-manipulation"
                        style={{ touchAction: 'manipulation' }}
                        aria-label="Back to conversation list"
                      >
                        <ArrowLeft className="h-5 w-5" />
                      </Button>
                      <StorageAvatar
                        src={getOtherParticipant(selectedConversation)?.avatar_url}
                        fallback={getOtherParticipant(selectedConversation)?.full_name.substring(0, 2).toUpperCase() || 'U'}
                        className="h-10 w-10 sm:h-12 sm:w-12 flex-shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <h2 className="font-semibold text-white text-sm sm:text-base truncate">
                          {getOtherParticipant(selectedConversation)?.full_name}
                        </h2>
                        <p className="text-xs text-gray-400 truncate">
                          {getOtherParticipant(selectedConversation)?.stage || 'User'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            className="min-w-[44px] min-h-[44px] touch-manipulation"
                            style={{ touchAction: 'manipulation' }}
                          >
                            <MoreVertical className="h-5 w-5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="bg-gray-900 border-gray-800">
                          <DropdownMenuItem
                            onClick={() => setDeleteConversationDialogOpen(true)}
                            className="text-red-500 touch-manipulation min-h-[44px]"
                            style={{ touchAction: 'manipulation' }}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            {t('messages.deleteConversation')}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => setBlockUserDialogOpen(true)}
                            className="text-red-500 touch-manipulation min-h-[44px]"
                            style={{ touchAction: 'manipulation' }}
                          >
                            <Ban className="h-4 w-4 mr-2" />
                            {t('messages.blockUser')}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </div>

                {/* Messages Area - Responsive for mobile */}
                <ScrollArea className="flex-1 px-2 sm:px-4 py-3 sm:py-4 messages-container" ref={scrollAreaRef}>
                  {messages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center px-4">
                      <div className="text-4xl mb-2">👋</div>
                      <p className="text-gray-400 text-sm sm:text-base">{t('messages.startConversationText')}</p>
                    </div>
                  ) : (
                    <div className="space-y-3 sm:space-y-4">
                      {messages.map((message) => {
                        const isOwn = message.sender_id === user.id;
                        return (
                          <div
                            key={message.id}
                            className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
                          >
                            <div className={`flex gap-2 items-start max-w-[90%] sm:max-w-[80%] ${isOwn ? 'flex-row-reverse' : 'flex-row'} group`}>
                              {!isOwn && message.sender && (
                                <StorageAvatar
                                  src={message.sender.avatar_url}
                                  fallback={message.sender.full_name.substring(0, 2).toUpperCase()}
                                  className="h-8 w-8 sm:h-10 sm:w-10 flex-shrink-0"
                                />
                              )}

                              {/* Three-dot menu for left side (other user's messages) */}
                              {!isOwn && (
                                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8 rounded-full text-gray-400 hover:text-gray-200 hover:bg-gray-800"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <MoreVertical className="h-4 w-4" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="start" className="bg-gray-900 border-gray-800">
                                      <DropdownMenuItem className="touch-manipulation min-h-[44px]">
                                        Reply
                                      </DropdownMenuItem>
                                      <DropdownMenuItem className="touch-manipulation min-h-[44px]">
                                        Forward
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              )}
                              <div className={`rounded-2xl overflow-hidden ${isOwn ? 'bg-amber-600 text-white' : 'bg-gray-800 text-gray-100'}`}>
                                {message.media_type === 'image' && message.media_url && (
                                  <div className="max-w-[280px] sm:max-w-xs">
                                    <StorageImage
                                      src={message.media_url}
                                      alt="Shared image"
                                      width={400}
                                      height={400}
                                      className="w-full h-auto rounded-lg"
                                      clickable={true}
                                    />
                                  </div>
                                )}
                                {message.media_type === 'video' && message.media_url && (
                                  <div className="max-w-[280px] sm:max-w-xs">
                                    <StorageVideo
                                      src={message.media_url}
                                      controls
                                      className="w-full h-auto rounded-lg"
                                    />
                                  </div>
                                )}
                                {message.media_type === 'audio' && message.media_url && (
                                  <div className={`rounded-2xl p-3 w-full ${
                                    isOwn
                                      ? 'bg-gradient-to-br from-amber-500 to-yellow-500'
                                      : 'bg-gray-800'
                                  }`}>
                                    <AudioPlayer
                                      src={message.media_url}
                                      compact
                                      className="w-full"
                                    />
                                  </div>
                                )}
                                {(message.media_type === 'text' || !message.media_type) && message.content && (
                                  <div className="px-3 sm:px-4 py-2 sm:py-3">
                                    <LinkifyText text={message.content} className="text-sm sm:text-base break-words" />
                                  </div>
                                )}
                              </div>

                              {/* Three-dot menu for right side (own messages) */}
                              {isOwn && (
                                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8 rounded-full text-gray-400 hover:text-gray-200 hover:bg-gray-800"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <MoreVertical className="h-4 w-4" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="bg-gray-900 border-gray-800">
                                      <DropdownMenuItem
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setMessageToDelete(message);
                                          setDeleteDialogOpen(true);
                                        }}
                                        className="text-red-500 focus:text-red-400 touch-manipulation min-h-[44px]"
                                      >
                                        <Trash2 className="h-4 w-4 mr-2" />
                                        {t('common.delete')}
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              )}
                            </div>

                            {/* Timestamp below bubble */}
                            <div className={`text-xs text-gray-400 mt-1 ${isOwn ? 'mr-10' : 'ml-10'}`}>
                              {formatDistanceToNow(new Date(message.created_at), { addSuffix: true })}
                            </div>
                          </div>
                        );
                      })}
                      <div ref={messagesEndRef} />
                    </div>
                  )}
                </ScrollArea>

                {/* Message Input */}
                <MediaMessageComposer
                  onSendText={sendMessage}
                  onSendMedia={sendMediaMessage}
                  disabled={sending}
                />
              </>
            )}
          </div>
        </div>
      </div>

      {/* Dialogs */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-gray-900 border-gray-800">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-gray-100">{t('messages.deleteMessageConfirm')}</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400">
              {t('common.delete')} {messageToDelete?.media_url && t('messages.mediaWillBeDeleted')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel 
              className="bg-gray-800 text-gray-100 hover:bg-gray-700 min-h-[44px] touch-manipulation"
              style={{ touchAction: 'manipulation' }}
              disabled={deleting}
            >
              {t('common.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDeleteMessage}
              onTouchEnd={(e) => {
                e.preventDefault();
                if (!deleting) {
                  handleDeleteMessage();
                }
              }}
              className="bg-red-600 hover:bg-red-700 min-h-[44px] touch-manipulation"
              style={{ touchAction: 'manipulation' }}
              disabled={deleting}
            >
              {deleting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {t('messages.deleting')}
                </>
              ) : (
                t('common.delete')
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteConversationDialogOpen} onOpenChange={setDeleteConversationDialogOpen}>
        <AlertDialogContent className="bg-gray-900 border-gray-800">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-gray-100">{t('messages.deleteConversationConfirm')}</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400">
              {t('messages.deleteConversationWarning')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel className="bg-gray-800 text-gray-100 hover:bg-gray-700 min-h-[44px] touch-manipulation" style={{ touchAction: 'manipulation' }}>
              {t('common.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConversation} className="bg-red-600 hover:bg-red-700 min-h-[44px] touch-manipulation" style={{ touchAction: 'manipulation' }}>
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={blockUserDialogOpen} onOpenChange={setBlockUserDialogOpen}>
        <AlertDialogContent className="bg-gray-900 border-gray-800">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-gray-100">{t('messages.blockUserConfirm')}</AlertDialogTitle>
            <AlertDialogDescription className="text-gray-400">
              {t('messages.blockUserWarning')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel className="bg-gray-800 text-gray-100 hover:bg-gray-700 min-h-[44px] touch-manipulation" style={{ touchAction: 'manipulation' }}>
              {t('common.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleBlockUser} className="bg-red-600 hover:bg-red-700 min-h-[44px] touch-manipulation" style={{ touchAction: 'manipulation' }}>
              {t('messages.blockUser')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </>
  );
}
