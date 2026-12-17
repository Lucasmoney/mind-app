import React, { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import type { MusicTrack } from '@mind/core';
import { TRACK_ASSETS, TRACK_BY_ID } from '@/data/demo/music';
import { useMusicStore } from '@/state/music';

interface MusicPlayerContextValue {
  track?: MusicTrack;
  playing: boolean;
  position: number;
  duration: number;
  toggle: () => void;
  next: () => void;
  previous: () => void;
  seek: (seconds: number) => void;
  repeat: 'off' | 'one' | 'all';
  shuffle: boolean;
  cycleRepeat: () => void;
  toggleShuffle: () => void;
}

const Ctx = createContext<MusicPlayerContextValue | null>(null);

export function useMusicPlayer(): MusicPlayerContextValue {
  const value = useContext(Ctx);
  if (!value) throw new Error('useMusicPlayer precisa estar dentro de MusicProvider');
  return value;
}

/**
 * One audio player for the whole tab shell, so music keeps playing while the
 * person navigates. Background playback is configured through expo-audio;
 * whether it survives is a platform/OS decision we state in the UI.
 */
export function MusicProvider({ children }: { children: React.ReactNode }) {
  const queue = useMusicStore((state) => state.queue);
  const currentIndex = useMusicStore((state) => state.currentIndex);
  const nextTrack = useMusicStore((state) => state.next);
  const previousTrack = useMusicStore((state) => state.previous);
  const repeat = useMusicStore((state) => state.repeat);
  const shuffle = useMusicStore((state) => state.shuffle);
  const setRepeat = useMusicStore((state) => state.setRepeat);
  const toggleShuffle = useMusicStore((state) => state.toggleShuffle);

  const currentId = queue[currentIndex];
  const track = currentId ? TRACK_BY_ID[currentId] : undefined;
  const asset = currentId ? TRACK_ASSETS[currentId] : undefined;

  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const loadedRef = useRef<string | null>(null);
  const endedRef = useRef<string | null>(null);

  useEffect(() => {
    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    });
  }, []);

  useEffect(() => {
    if (!currentId || !asset || loadedRef.current === currentId) return;
    loadedRef.current = currentId;
    endedRef.current = null;
    player.replace(asset);
    player.play();
    if (track) {
      player.setActiveForLockScreen(true, {
        title: track.title,
        artist: track.artist,
        albumTitle: track.album ?? 'MIND',
      });
    }
  }, [player, asset, currentId, track]);

  useEffect(() => {
    if (!currentId || !status.duration) return;
    const ended = status.currentTime >= status.duration - 0.35 && !status.playing;
    if (!ended || endedRef.current === currentId) return;
    endedRef.current = currentId;
    if (repeat === 'one') {
      void player.seekTo(0);
      player.play();
    } else {
      nextTrack();
    }
  }, [status, currentId, repeat, nextTrack, player]);

  const value = useMemo<MusicPlayerContextValue>(
    () => ({
      track,
      playing: status.playing,
      position: status.currentTime ?? 0,
      duration: status.duration ?? 0,
      toggle: () => (status.playing ? player.pause() : player.play()),
      next: () => {
        nextTrack();
      },
      previous: () => {
        previousTrack();
      },
      seek: (seconds) => {
        void player.seekTo(seconds);
      },
      repeat,
      shuffle,
      cycleRepeat: () => setRepeat(repeat === 'off' ? 'all' : repeat === 'all' ? 'one' : 'off'),
      toggleShuffle,
    }),
    [track, status.playing, status.currentTime, status.duration, player, nextTrack, previousTrack, repeat, shuffle, setRepeat, toggleShuffle],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
