import { createParser } from 'eventsource-parser';
import { fetch as expoFetch } from 'expo/fetch';
import { File, Paths } from 'expo-file-system';

import { apiUrl, bearerHeaders } from './api';

/** Reads a server-sent event stream, calling onEvent with each parsed JSON payload. */
async function readEvents(response: Response, onEvent: (payload: any) => void) {
  if (!response.ok || !response.body) throw new Error((await response.text()) || 'Voice service unavailable.');
  let failure: Error | null = null;
  const parser = createParser({
    onEvent(event) {
      if (failure) return;
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === 'error' || payload.error) throw new Error(payload.message || payload.error?.message || 'Voice request failed.');
        onEvent(payload);
      } catch (e) {
        failure = e instanceof Error ? e : new Error('Voice request failed.');
      }
    },
  });
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  while (true) {
    const next = await reader.read();
    if (next.done) break;
    parser.feed(next.value);
    if (failure) {
      await reader.cancel();
      throw failure;
    }
  }
  parser.reset({ consume: true });
  if (failure) throw failure;
}

/**
 * Sends a recorded WAV clip to /api/transcribe. The recording is deleted afterwards,
 * matching the web app's promise that recordings are transcribed then discarded.
 */
export async function transcribeRecording(uri: string, signal?: AbortSignal): Promise<string> {
  const file = new File(uri);
  try {
    if (file.size > 10 * 1024 * 1024) throw new Error('Recording is too long. Keep it under about five minutes.');
    // Build the multipart body by hand: the server requires the part's type to be exactly audio/wav,
    // and the platform's guessed MIME type for .wav files varies (e.g. audio/x-wav on Android).
    const boundary = `----CounselAid${Math.random().toString(36).slice(2)}`;
    const head = new TextEncoder().encode(
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="recording.wav"\r\nContent-Type: audio/wav\r\n\r\n`,
    );
    const tail = new TextEncoder().encode(`\r\n--${boundary}--\r\n`);
    const audio = await file.bytes();
    const body = new Uint8Array(head.length + audio.length + tail.length);
    body.set(head);
    body.set(audio, head.length);
    body.set(tail, head.length + audio.length);
    const response = await expoFetch(apiUrl('/api/transcribe'), {
      method: 'POST',
      headers: { ...(await bearerHeaders()), 'Content-Type': `multipart/form-data; boundary=${boundary}` },
      body,
      signal,
    });
    let text = '';
    let done = false;
    await readEvents(response as unknown as Response, (p) => {
      if (p.type === 'transcript.text.delta') text += p.delta || '';
      if (p.type === 'transcript.text.done') {
        text = p.text || text;
        done = true;
      }
    });
    if (!done || !text.trim()) throw new Error('No complete transcript received. Please type instead.');
    return text.trim();
  } finally {
    try {
      if (file.exists) file.delete();
    } catch {}
  }
}

const SPEECH_RATE = 24000; // /api/speech streams 24 kHz mono 16-bit PCM.

function wavHeader(dataBytes: number, sampleRate: number) {
  const header = new Uint8Array(44);
  const view = new DataView(header.buffer);
  const tag = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };
  tag(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  tag(8, 'WAVE');
  tag(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, 'data');
  view.setUint32(40, dataBytes, true);
  return header;
}

function decodeBase64(value: string) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Requests spoken audio for `text` from /api/speech and writes it to a cached WAV file.
 * Returns the file URI for playback with expo-audio.
 */
export async function synthesizeSpeech(text: string, signal?: AbortSignal): Promise<string> {
  const response = await expoFetch(apiUrl('/api/speech'), {
    method: 'POST',
    headers: { ...(await bearerHeaders()), 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: text.slice(0, 12000) }),
    signal,
  });
  const chunks: Uint8Array[] = [];
  let completed = false;
  await readEvents(response as unknown as Response, (p) => {
    if (p.type === 'speech.audio.done') completed = true;
    else if (p.type === 'speech.audio.delta') {
      if (!p.audio) throw new Error('Invalid speech audio.');
      chunks.push(decodeBase64(p.audio));
    }
  });
  let size = chunks.reduce((n, c) => n + c.length, 0);
  if (!completed || !size) throw new Error('Incomplete spoken response.');
  size -= size % 2;
  const wav = new Uint8Array(44 + size);
  wav.set(wavHeader(size, SPEECH_RATE));
  let offset = 44;
  for (const chunk of chunks) {
    const take = Math.min(chunk.length, 44 + size - offset);
    wav.set(chunk.subarray(0, take), offset);
    offset += take;
  }
  const file = new File(Paths.cache, `speech-${Date.now()}.wav`);
  file.create();
  file.write(wav);
  return file.uri;
}
