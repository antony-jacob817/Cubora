import { useState } from 'react';
import { Copy, Check, Link2, Crown, CheckCircle2, Clock, LogOut, Shield } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { clsx } from 'clsx';
import {
  formatFormatLabel,
  getTierBadgeStyle,
  type RoomState
} from '@/services/multiplayerSocket';

interface PrivateRoomLobbyProps {
  room: RoomState;
  currentUserId: string;
  onToggleReady: () => void;
  onLeaveRoom: () => void;
}

export function PrivateRoomLobby({
  room,
  currentUserId,
  onToggleReady,
  onLeaveRoom
}: PrivateRoomLobbyProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const me = room.players.find((p) => p.userId === currentUserId) || null;
  const slots = [room.players[0] || null, room.players[1] || null];

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.roomCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleCopyInvite = async () => {
    try {
      const url = `${window.location.origin}/multiplayer?room=${room.roomCode}`;
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto flex flex-col gap-4 sm:gap-5">
      {/* Room Code Header Card */}
      <Card className="rounded-3xl p-5 sm:p-6 hover:translate-y-0 theme-tint-border">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className="px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider theme-tint-bg theme-tint-border text-slate-800 dark:text-white"
              >
                Private Room
              </Badge>
              <Badge
                variant="outline"
                className="px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-gray-300"
              >
                {formatFormatLabel(room.format)} • Unranked
              </Badge>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-mono font-black text-3xl sm:text-4xl tracking-[0.22em] text-slate-900 dark:text-white select-all">
                {room.roomCode}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-gray-400">
              Share this code or invite link with your opponent. Match starts automatically once both players are ready.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2 shrink-0 w-full sm:w-auto">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleCopyCode}
              className="!w-full sm:!w-auto h-10 px-4 text-xs font-bold gap-1.5 rounded-xl justify-center whitespace-nowrap"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode ? 'Code Copied' : 'Copy Code'}</span>
            </Button>
            <Button
              variant="glow"
              size="sm"
              onClick={handleCopyInvite}
              className="!w-full sm:!w-auto h-10 px-4 text-xs font-bold gap-1.5 rounded-xl justify-center whitespace-nowrap"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Copied!' : 'Copy Invite Link'}</span>
            </Button>
          </div>
        </div>
      </Card>

      {/* 2 Player Slots */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {slots.map((player, idx) => {
          const isMe = player?.userId === currentUserId;
          return (
            <Card
              key={player ? player.playerId : `empty-${idx}`}
              className={clsx(
                'rounded-2xl p-5 hover:translate-y-0',
                player?.ready && 'border-emerald-500/40'
              )}
            >
              {player ? (
                <div className="flex flex-col gap-4 h-full">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        src={player.avatar}
                        name={player.username}
                        alt={player.username}
                        className="w-12 h-12 rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-100 dark:bg-white/5 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
                            {player.username}
                          </span>
                          {player.isHost && <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                            {player.elo} Elo
                          </span>
                          <span
                            className={clsx(
                              'px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase tracking-wider border',
                              getTierBadgeStyle(player.tier)
                            )}
                          >
                            {player.tier}
                          </span>
                        </div>
                      </div>
                    </div>

                    {isMe && (
                      <Badge
                        variant="outline"
                        className="px-2 py-0.5 text-[9px] font-mono uppercase theme-tint-bg theme-tint-border text-slate-800 dark:text-white shrink-0"
                      >
                        You
                      </Badge>
                    )}
                  </div>

                  <div className="mt-auto pt-3 border-t border-slate-200/70 dark:border-white/[0.07] flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500 dark:text-gray-400 font-medium">
                      {player.isHost ? 'Room Host' : 'Challenger'}
                    </span>
                    {player.ready ? (
                      <span className="inline-flex items-center gap-1 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Ready
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-mono text-amber-600 dark:text-amber-400">
                        <Clock className="w-3.5 h-3.5" />
                        Waiting...
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-center min-h-[128px] gap-2">
                  <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-white/5 border border-dashed border-slate-300 dark:border-white/20 flex items-center justify-center">
                    <Shield className="w-5 h-5 text-slate-400 dark:text-gray-500" />
                  </div>
                  <p className="text-sm font-bold text-slate-700 dark:text-gray-300">
                    Waiting for opponent...
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-gray-400">
                    Slot 2 of 2 open
                  </p>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Controls */}
      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <Button
          variant="secondary"
          onClick={onLeaveRoom}
          className="!w-full sm:!w-auto h-11 px-5 text-xs font-bold gap-2 rounded-xl justify-center"
        >
          <LogOut className="w-4 h-4" />
          <span>Leave Room</span>
        </Button>

        <Button
          variant={me?.ready ? 'secondary' : 'glow'}
          onClick={onToggleReady}
          disabled={room.players.length < 2 && !me?.ready}
          className="!w-full sm:!w-auto min-w-[200px] h-11 px-6 text-xs font-bold uppercase tracking-wider gap-2 rounded-xl justify-center"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>
            {room.players.length < 2
              ? 'Waiting for Player 2'
              : me?.ready
                ? 'Cancel Ready'
                : 'Ready to Race'}
          </span>
        </Button>
      </div>
    </div>
  );
}
