import {
  createAudioPlayer,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioStream,
  type AudioPlayer,
} from 'expo-audio';
import { File } from 'expo-file-system';
import { useCallback, useEffect, useRef, useState } from 'react';

import { synthesizeSpeech, transcribeRecording } from '@/lib/voice';

/**
 * Records a 16 kHz mono WAV clip (the format /api/transcribe accepts) and transcribes it.
 * Uses expo-audio's PCM stream recorder because the standard recorder cannot write WAV on Android.
 */
export function useDictation() {
  const { stream } = useAudioStream({ sampleRate: 16000, channels: 1, encoding: 'int16' });
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const active = useRef(false);

  useEffect(
    () => () => {
      if (active.current) {
        try {
          stream.stop();
        } catch {}
      }
    },
    [stream],
  );

  const start = useCallback(async () => {
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) throw new Error('Microphone access was denied. You can type instead.');
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await stream.start();
    await stream.startFileRecordingAsync({ format: 'wav' });
    active.current = true;
    setRecording(true);
  }, [stream]);

  /** Stops recording and returns the transcript. The clip is deleted after upload. */
  const stop = useCallback(async () => {
    if (!active.current) return '';
    active.current = false;
    setRecording(false);
    const result = await stream.stopFileRecordingAsync();
    stream.stop();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (result.size < 2048 || result.duration < 0.3) {
      new File(result.uri).delete();
      throw new Error('Recording was empty; please record again.');
    }
    setTranscribing(true);
    try {
      return await transcribeRecording(result.uri);
    } finally {
      setTranscribing(false);
    }
  }, [stream]);

  return { recording, transcribing, start, stop };
}

/** Plays spoken versions of responses through /api/speech, caching audio per message id. */
export function useSpeech() {
  const player = useRef<AudioPlayer | null>(null);
  const aborter = useRef<AbortController | null>(null);
  const cache = useRef(new Map<string, string>());
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [paused, setPaused] = useState(false);

  const stop = useCallback(() => {
    aborter.current?.abort();
    aborter.current = null;
    player.current?.remove();
    player.current = null;
    setSpeakingId(null);
    setLoading(false);
    setPaused(false);
  }, []);

  useEffect(
    () => () => {
      stop();
      for (const uri of cache.current.values()) {
        try {
          new File(uri).delete();
        } catch {}
      }
    },
    [stop],
  );

  const speak = useCallback(
    async (id: string, text: string) => {
      stop();
      setSpeakingId(id);
      try {
        let uri = cache.current.get(id);
        if (!uri) {
          setLoading(true);
          aborter.current = new AbortController();
          uri = await synthesizeSpeech(text, aborter.current.signal);
          cache.current.set(id, uri);
          setLoading(false);
        }
        await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
        const next = createAudioPlayer({ uri });
        player.current = next;
        next.addListener('playbackStatusUpdate', (status) => {
          if (status.didJustFinish && player.current === next) stop();
        });
        next.play();
      } catch (e) {
        stop();
        if (!(e instanceof Error && e.name === 'AbortError')) throw e;
      }
    },
    [stop],
  );

  const togglePause = useCallback(() => {
    const current = player.current;
    if (!current) return;
    if (current.playing) {
      current.pause();
      setPaused(true);
    } else {
      current.play();
      setPaused(false);
    }
  }, []);

  return { speak, stop, togglePause, speakingId, loading, paused };
}
