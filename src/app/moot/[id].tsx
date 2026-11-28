import { useChat } from '@ai-sdk/react';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DefaultChatTransport, type UIMessage } from 'ai';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChatHeader } from '@/components/chat-header';
import { Composer, MessageBubble, MicButton, Thinking, messageText } from '@/components/chat';
import { Button, Card, ErrorState, Loading, Text } from '@/components/ui';
import { useDictation, useSpeech } from '@/hooks/use-voice';
import { apiUrl, bearerHeaders, postJson, streamingFetch } from '@/lib/api';
import { mootQuery, type Assessment, type MootSession } from '@/lib/data';
import { CRITERIA, courtLabel } from '@/lib/shared/moot-rules';
import { fonts, radius, space } from '@/lib/theme';
import { useTheme } from '@/providers/theme-provider';

export default function MootScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useQuery(mootQuery(id));
  const { colors } = useTheme();
  if (query.isPending) return <Loading />;
  if (query.isError)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <ChatHeader title="Moot hearing" />
        <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
      </SafeAreaView>
    );
  return <MootHearing key={id} session={query.data} />;
}

function MootHearing({ session }: { session: MootSession }) {
  const { colors } = useTheme();
  const client = useQueryClient();
  const [text, setText] = useState('');
  const [showProblem, setShowProblem] = useState(false);
  const [assessing, setAssessing] = useState(false);
  const [assessment, setAssessment] = useState<Assessment | null>(session.assessment as Assessment | null);
  const scroll = useRef<ScrollViewInstance>(null);
  const dictation = useDictation();
  const speech = useSpeech();
  const voice = session.mode === 'voice';

  const transport = useMemo(
    () => new DefaultChatTransport({ api: apiUrl('/api/moot-chat'), fetch: streamingFetch, headers: bearerHeaders, body: () => ({ sessionId: session.id }) }),
    [session.id],
  );
  const initial = useMemo(() => ((session.messages as unknown as UIMessage[]) ?? []), [session.messages]);
  const { messages, sendMessage, status, stop, error } = useChat({
    id: `moot-${session.id}`,
    messages: initial,
    transport,
    onFinish: ({ message }) => {
      void client.invalidateQueries({ queryKey: ['moots'] });
      // In spoken hearings the Bench reads its question aloud.
      if (voice) void speech.speak(message.id, messageText(message)).catch(() => Alert.alert("The Bench's voice is unavailable", 'Read the question instead.'));
    },
  });
  const busy = status === 'submitted' || status === 'streaming';
  const ended = !!assessment;
  const started = messages.some((m) => m.role === 'user');

  // Optional hearing clock, which starts with counsel's first submission.
  const [remaining, setRemaining] = useState<number | null>(session.timer_minutes ? session.timer_minutes * 60 : null);
  useEffect(() => {
    if (remaining === null || !started || ended || remaining <= 0) return;
    const t = setTimeout(() => setRemaining((r) => (r ?? 0) - 1), 1000);
    return () => clearTimeout(t);
  }, [remaining, started, ended]);
  useEffect(() => {
    if (remaining === 0 && !ended) Alert.alert('Time has expired, Counsel.', 'Conclude your submissions and request the assessment.');
  }, [remaining, ended]);

  async function submit(value = text) {
    if (!value.trim() || busy || ended) return;
    setText('');
    await sendMessage({ text: value });
  }

  async function toggleRecording() {
    try {
      if (dictation.recording) {
        const said = await dictation.stop();
        setText((t) => (t ? `${t} ${said}` : said));
      } else {
        speech.stop();
        await dictation.start();
      }
    } catch (e) {
      Alert.alert('Microphone unavailable', e instanceof Error ? e.message : 'You can type instead.');
    }
  }

  function assess() {
    Alert.alert('Conclude your submissions?', 'The Bench will close the hearing and give its assessment.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Conclude & assess',
        onPress: async () => {
          setAssessing(true);
          try {
            const result = await postJson<Assessment>('/api/moot-assess', { sessionId: session.id });
            setAssessment(result);
            void client.invalidateQueries({ queryKey: ['moots'] });
            void client.invalidateQueries({ queryKey: ['moot', session.id] });
          } catch (e) {
            Alert.alert('Assessment unavailable', e instanceof Error ? e.message : 'Please try again later.');
          } finally {
            setAssessing(false);
          }
        },
      },
    ]);
  }

  const clock =
    remaining !== null ? `${String(Math.floor(Math.max(remaining, 0) / 60)).padStart(2, '0')}:${String(Math.max(remaining, 0) % 60).padStart(2, '0')}` : null;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <ChatHeader
        title={session.title}
        subtitle={`${courtLabel(session.court, session.proceeding)} · Counsel for the ${session.side}`}
        right={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            {clock ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3, borderColor: remaining! <= 60 ? colors.destructive : colors.border }}>
                <Ionicons name="timer-outline" size={13} color={remaining! <= 60 ? colors.destructive : colors.foreground} />
                <Text style={{ fontFamily: 'monospace', fontSize: 12, color: remaining! <= 60 ? colors.destructive : colors.foreground }}>{clock}</Text>
              </View>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityLabel="Show problem" onPress={() => setShowProblem((v) => !v)} style={{ padding: 8 }}>
              <Ionicons name="document-text-outline" size={20} color={showProblem ? colors.goldDeep : colors.foreground} />
            </Pressable>
          </View>
        }
      />
      {showProblem ? (
        <ScrollView style={{ maxHeight: 220, backgroundColor: colors.secondary, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border }} contentContainerStyle={{ padding: space.lg }}>
          <Text variant="muted">{session.problem}</Text>
        </ScrollView>
      ) : null}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: space.lg, gap: space.xl, paddingBottom: space.xl }}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}>
          {!messages.length && (
            <View style={{ paddingVertical: 32, alignItems: 'center', gap: 12 }}>
              <Text variant="eyebrow">The court is sitting</Text>
              <Text variant="heading" style={{ textAlign: 'center' }}>Rise and announce your appearance, Counsel.</Text>
              <Button title="Announce appearance" onPress={() => void submit(`May it please the court, I appear as Counsel for the ${session.side}.`)} />
            </View>
          )}
          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} assistantLabel="The Bench" accent />
          ))}
          {status === 'submitted' && <Thinking label="The Bench is considering…" />}
          {error ? <Text variant="small" style={{ color: colors.destructive }}>{error.message}</Text> : null}
          {assessment ? <AssessmentCard assessment={assessment} /> : null}
        </ScrollView>

        {!ended ? (
          <View style={{ paddingHorizontal: space.md, paddingBottom: space.sm, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {speech.speakingId ? <Button title={speech.loading ? 'Preparing voice…' : 'Stop the Bench'} icon="volume-high-outline" variant="outline" size="sm" onPress={speech.stop} /> : null}
              <View style={{ flex: 1 }} />
              {started ? <Button title={assessing ? 'Assessing…' : 'Conclude & assess'} variant="secondary" size="sm" loading={assessing} disabled={busy} onPress={assess} /> : null}
            </View>
            <Composer
              value={text}
              onChange={setText}
              onSubmit={() => void submit()}
              onStop={() => void stop()}
              busy={busy}
              placeholder={voice ? 'Speak, or type your submission…' : 'My Lord, my submission is…'}
              maxLength={8000}
              status={dictation.recording ? 'Recording…' : dictation.transcribing ? 'Transcribing…' : voice ? 'Recordings are transcribed then discarded.' : ''}
              tools={voice ? <MicButton recording={dictation.recording} transcribing={dictation.transcribing} disabled={busy} onPress={() => void toggleRecording()} /> : null}
            />
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function AssessmentCard({ assessment }: { assessment: Assessment }) {
  const { colors } = useTheme();
  const average = (CRITERIA.reduce((n, c) => n + assessment[c.key].score, 0) / CRITERIA.length).toFixed(1);
  return (
    <Card style={{ gap: 12 }}>
      <Text variant="eyebrow">Assessment of the Bench</Text>
      <Text style={{ fontFamily: fonts.display, fontSize: 40, lineHeight: 46 }}>
        {average}
        <Text variant="muted"> /10 overall</Text>
      </Text>
      {CRITERIA.map((c) => (
        <View key={c.key} style={{ backgroundColor: colors.secondary, borderRadius: radius.md, padding: 12, gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="label">{c.label}</Text>
            <Text style={{ fontFamily: 'monospace', fontSize: 14 }}>{assessment[c.key].score}/10</Text>
          </View>
          <Text variant="muted">{assessment[c.key].comment}</Text>
        </View>
      ))}
      <Text>{assessment.summary}</Text>
      {assessment.improvements.map((item) => (
        <View key={item} style={{ flexDirection: 'row', gap: 8 }}>
          <Text>•</Text>
          <Text style={{ flex: 1 }}>{item}</Text>
        </View>
      ))}
      <Text variant="small">Authorities you cited were not independently verified during this hearing.</Text>
    </Card>
  );
}
