'use client';

import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { X, Mic, MicOff, Video, VideoOff, Hand, UserMinus, Volume2, VolumeX } from 'lucide-react';
import { StorageAvatar } from './storage-avatar';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

interface Participant {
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
}

interface VideoParticipantsListProps {
  participants: Participant[];
  onClose: () => void;
  isHost: boolean;
  onMuteParticipant?: (participantId: string) => void;
  onRemoveParticipant?: (participantId: string) => void;
  currentUserId: string;
}

export function VideoParticipantsList({
  participants,
  onClose,
  isHost,
  onMuteParticipant,
  onRemoveParticipant,
  currentUserId,
}: VideoParticipantsListProps) {
  const sortedParticipants = [...participants].sort((a, b) => {
    if (a.is_host && !b.is_host) return -1;
    if (!a.is_host && b.is_host) return 1;
    if (a.hand_raised && !b.hand_raised) return -1;
    if (!a.hand_raised && b.hand_raised) return 1;
    return a.name.localeCompare(b.name);
  });

  return (
    <Card className="h-full bg-gray-900 border-gray-800 flex flex-col">
      <div className="flex items-center justify-between p-4 border-b border-gray-800">
        <div className="flex items-center gap-2">
          <h3 className="text-lg font-semibold text-white">Participants</h3>
          <Badge className="bg-gray-800 text-gray-300">{participants.length}</Badge>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} className="text-gray-400 hover:text-white">
          <X className="w-5 h-5" />
        </Button>
      </div>

      <ScrollArea className="flex-1 p-4">
        <div className="space-y-2">
          {sortedParticipants.map((participant) => {
            const isCurrentUser = participant.user_id === currentUserId;
            return (
              <div
                key={participant.id}
                className="flex items-center justify-between p-3 bg-gray-800 rounded-lg hover:bg-gray-750 transition-colors"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <StorageAvatar
                    src={participant.avatar}
                    fallback={participant.name[0]?.toUpperCase()}
                    className="w-10 h-10 flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-white font-medium truncate">
                        {participant.name}
                        {isCurrentUser && ' (You)'}
                      </span>
                      {participant.is_host && (
                        <Badge className="bg-yellow-500 text-black text-xs px-2 py-0.5 border-0 flex-shrink-0">
                          Admin
                        </Badge>
                      )}
                      {participant.hand_raised && (
                        <Hand className="w-4 h-4 text-yellow-500 flex-shrink-0 animate-bounce" />
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      {participant.is_muted ? (
                        <MicOff className="w-3 h-3 text-red-500" />
                      ) : (
                        <Mic className="w-3 h-3 text-green-500" />
                      )}
                      {participant.is_camera_off ? (
                        <VideoOff className="w-3 h-3 text-gray-500" />
                      ) : (
                        <Video className="w-3 h-3 text-green-500" />
                      )}
                      {participant.is_screen_sharing && (
                        <Badge className="bg-blue-500 text-white text-xs px-1.5 py-0">Sharing</Badge>
                      )}
                    </div>
                  </div>
                </div>

                {isHost && !isCurrentUser && (
                  <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                    {onMuteParticipant && !participant.is_muted && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onMuteParticipant(participant.id)}
                        className="text-gray-400 hover:text-white h-8 w-8"
                      >
                        <VolumeX className="w-4 h-4" />
                      </Button>
                    )}
                    {onRemoveParticipant && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-red-400 hover:text-red-300 h-8 w-8"
                          >
                            <UserMinus className="w-4 h-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="bg-gray-900 border-gray-800">
                          <AlertDialogHeader>
                            <AlertDialogTitle className="text-white">Remove Participant</AlertDialogTitle>
                            <AlertDialogDescription className="text-gray-400">
                              Are you sure you want to remove {participant.name} from the call? They won&apos;t be
                              able to rejoin unless you unlock the room.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel className="bg-gray-800 text-white border-gray-700">
                              Cancel
                            </AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => onRemoveParticipant(participant.id)}
                              className="bg-red-500 hover:bg-red-600 text-white"
                            >
                              Remove
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </ScrollArea>

      {isHost && (
        <div className="p-4 border-t border-gray-800 space-y-2">
          <p className="text-xs text-gray-500 mb-3">Host Controls</p>
          {onMuteParticipant && (
            <Button
              variant="outline"
              className="w-full bg-gray-800 border-gray-700 text-white hover:bg-gray-700"
              onClick={() => {
                participants.forEach((p) => {
                  if (!p.is_host && !p.is_muted) {
                    onMuteParticipant(p.id);
                  }
                });
              }}
            >
              <VolumeX className="w-4 h-4 mr-2" />
              Mute All Participants
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
