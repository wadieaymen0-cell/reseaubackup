"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Check, Trash2, ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatDistanceToNow } from 'date-fns';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import { StorageAvatar } from '@/components/storage-avatar';
import {
  getNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification
} from '@/lib/notifications';
import { useTranslation } from '@/lib/i18n';
import { decodeHtmlEntities } from '@/lib/sanitize';

interface Notification {
  id: string;
  user_id: string;
  actor_id: string;
  type: string;
  entity_type: string | null;
  entity_id: string | null;
  content: string;
  is_read: boolean;
  created_at: string;
  actor?: {
    id: string;
    full_name: string;
    avatar_url: string | null;
    stage: string | null;
  };
}

export default function NotificationsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { t } = useTranslation();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/sign-in');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      loadNotifications();
      loadUnreadCount();

      // Set up realtime subscription
      const channel = supabase
        .channel('notifications-page-realtime')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${user.id}`
          },
          () => {
            loadNotifications();
            loadUnreadCount();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [user?.id]);

  const loadNotifications = async () => {
    if (!user) return;
    setLoading(true);
    const data = await getNotifications(user.id, 100); // Load more on full page
    setNotifications(data);
    setLoading(false);
  };

  const loadUnreadCount = async () => {
    if (!user) return;
    const count = await getUnreadNotificationCount(user.id);
    setUnreadCount(count);
  };

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.is_read) {
      await markNotificationAsRead(notification.id);
      loadUnreadCount();
      // Update local state
      setNotifications(prev =>
        prev.map(n => n.id === notification.id ? { ...n, is_read: true } : n)
      );
    }

    // Navigate based on notification type
    switch (notification.type) {
      case 'follow':
      case 'profile_view':
      case 'cofounder_like':
        if (notification.actor_id) {
          router.push(`/profile/${notification.actor_id}`);
        }
        break;

      case 'connection_request':
      case 'connection_accepted':
        router.push('/network');
        break;

      case 'post_like':
      case 'post_share':
      case 'post_mention':
      case 'post_comment':
      case 'comment_mention':
      case 'comment_reply':
        if (notification.entity_id) {
          router.push(`/post/${notification.entity_id}`);
        } else {
          router.push('/feed');
        }
        break;

      case 'community_post':
      case 'community_join':
      case 'community_invite':
      case 'community_mention':
        if (notification.entity_id) {
          router.push(`/communities/${notification.entity_id}`);
        } else {
          router.push('/communities');
        }
        break;

      case 'event_invite':
      case 'event_rsvp':
      case 'event_reminder':
        router.push('/events');
        break;

      case 'cofounder_match':
      case 'cofounder_message':
        if (notification.actor_id && user) {
          const { data: match } = await supabase
            .from('cofounder_matches')
            .select('id')
            .or(`and(user_id.eq.${user.id},matched_user_id.eq.${notification.actor_id}),and(user_id.eq.${notification.actor_id},matched_user_id.eq.${user.id})`)
            .eq('status', 'accepted')
            .maybeSingle();

          if (match) {
            router.push(`/cofounder-match/chat/${match.id}`);
          } else {
            router.push('/cofounder-match');
          }
        } else {
          router.push('/cofounder-match');
        }
        break;

      case 'message':
      case 'direct_message':
        router.push('/messages');
        break;

      case 'call_invite':
      case 'missed_call':
        if (notification.entity_id) {
          router.push(`/call/${notification.entity_id}`);
        } else {
          router.push('/messages');
        }
        break;

      default:
        router.push('/feed');
    }
  };

  const handleMarkAllRead = async () => {
    if (!user) return;
    await markAllNotificationsAsRead(user.id);
    loadNotifications();
    loadUnreadCount();
  };

  const handleDelete = async (e: React.MouseEvent, notificationId: string) => {
    e.stopPropagation();
    await deleteNotification(notificationId);
    setNotifications(prev => prev.filter(n => n.id !== notificationId));
    loadUnreadCount();
  };

  const getNotificationIcon = (type: string) => {
    const iconMap: Record<string, string> = {
      follow: '👥',
      connection_request: '🤝',
      connection_accepted: '✅',
      message: '💬',
      post_like: '❤️',
      post_comment: '💭',
      post_share: '🔄',
      post_mention: '🏷️',
      comment_mention: '🏷️',
      community_invite: '🏘️',
      community_post: '📝',
      community_join: '🎉',
      community_mention: '🏷️',
      event_invite: '📅',
      event_rsvp: '✓',
      event_reminder: '⏰',
      cofounder_match: '🚀',
      cofounder_like: '💚',
      cofounder_message: '💬',
      profile_view: '👀'
    };
    return iconMap[type] || '🔔';
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-950 via-stone-950 to-gray-900 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-stone-950 to-gray-900">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.back()}
            className="text-gray-300 hover:text-amber-400 hover:bg-gray-800"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-gray-100 flex items-center gap-2">
              <Bell className="h-6 w-6 text-amber-500" />
              {t('notifications.title')}
              {unreadCount > 0 && (
                <Badge className="bg-gradient-to-r from-amber-500 to-yellow-500 text-gray-900 border-0">
                  {unreadCount} {t('notifications.unread')}
                </Badge>
              )}
            </h1>
          </div>
          {unreadCount > 0 && (
            <Button
              variant="outline"
              onClick={handleMarkAllRead}
              className="border-amber-500 text-amber-400 hover:bg-amber-500 hover:text-gray-900"
            >
              <Check className="h-4 w-4 mr-2" />
              {t('notifications.markAllRead')}
            </Button>
          )}
        </div>

        {/* Notifications List */}
        <Card className="bg-gray-900/80 border-gray-800">
          <CardContent className="p-0">
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 px-4">
                <Bell className="h-16 w-16 text-gray-600 mb-4" />
                <p className="text-gray-400 text-lg text-center">{t('notifications.noNotificationsYet')}</p>
                <p className="text-gray-500 text-sm mt-2">{t('notifications.noNotificationsDesc')}</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-800">
                {notifications.map((notification) => (
                  <div
                    key={notification.id}
                    onClick={() => handleNotificationClick(notification)}
                    className={`p-4 hover:bg-gray-800 cursor-pointer transition-colors ${
                      !notification.is_read ? 'bg-gray-800/50 border-l-4 border-l-amber-500' : ''
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div className="relative flex-shrink-0">
                        <StorageAvatar
                          src={notification.actor?.avatar_url || undefined}
                          alt={notification.actor?.full_name || 'User'}
                          fallback={notification.actor?.full_name
                            ?.split(' ')
                            .map((n) => n[0])
                            .join('') || '?'}
                          className="h-12 w-12 border-2 border-amber-500"
                        />
                        <div className="absolute -bottom-1 -right-1 text-xl">
                          {getNotificationIcon(notification.type)}
                        </div>
                      </div>

                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-base ${
                            notification.is_read ? 'text-gray-400' : 'text-gray-200 font-medium'
                          }`}
                        >
                          {decodeHtmlEntities(notification.content)}
                        </p>
                        <p className="text-sm text-gray-500 mt-1">
                          {formatDistanceToNow(new Date(notification.created_at), {
                            addSuffix: true
                          })}
                        </p>
                      </div>

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => handleDelete(e, notification.id)}
                        className="text-gray-500 hover:text-red-400 hover:bg-gray-800 flex-shrink-0"
                      >
                        <Trash2 className="h-5 w-5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

