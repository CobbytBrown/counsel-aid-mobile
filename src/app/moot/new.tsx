import { useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Button, Field, Screen, Segmented, Text } from '@/components/ui';
import { createMoot } from '@/lib/data';
import { COURTS, PRESET_PROBLEMS, TIMER_OPTIONS, sidesFor, type Court } from '@/lib/shared/moot-rules';
import { radius } from '@/lib/theme';
import { useTheme } from '@/providers/theme-provider';

export default function NewMoot() {
  const { colors } = useTheme();
  const client = useQueryClient();
  const first = PRESET_PROBLEMS[0]!;
  const [source, setSource] = useState<'preset' | 'own'>('preset');
  const [preset, setPreset] = useState(first.id);
  const [title, setTitle] = useState('');
  const [problem, setProblem] = useState('');
  const [court, setCourt] = useState<Court>(first.court);
  const [proceeding, setProceeding] = useState(first.proceeding);
  const [side, setSide] = useState(sidesFor(first.court, first.proceeding)[0] ?? '');
  const [mode, setMode] = useState<'text' | 'voice'>('text');
  const [timer, setTimer] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  function pickPreset(id: string) {
    const p = PRESET_PROBLEMS.find((x) => x.id === id)!;
    setPreset(id);
    setCourt(p.court);
    setProceeding(p.proceeding);
    setSide(sidesFor(p.court, p.proceeding)[0]!);
  }
  function pickCourt(c: Court) {
    const next = Object.keys(COURTS[c].proceedings)[0]!;
    setCourt(c);
    setProceeding(next);
    setSide(sidesFor(c, next)[0]!);
  }
  function pickProceeding(p: string) {
    setProceeding(p);
    setSide(sidesFor(court, p)[0]!);
  }

  async function importProblem() {
    const result = await DocumentPicker.getDocumentAsync({ type: ['text/plain', 'text/markdown', 'text/*'], copyToCacheDirectory: true });
    if (result.canceled) return;
    const asset = result.assets[0]!;
    if (!/\.(txt|md)$/i.test(asset.name) || (asset.size ?? 0) > 200_000) {
      Alert.alert('Unsupported file', 'Upload a plain text file under 200 KB, or paste the problem.');
      return;
    }
    setProblem(await new File(asset.uri).text());
    if (!title) setTitle(asset.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
  }

  async function start() {
    const p = PRESET_PROBLEMS.find((x) => x.id === preset)!;
    setBusy(true);
    try {
      const r = await createMoot({
        title: source === 'preset' ? p.title : title || 'My moot problem',
        court,
        proceeding,
        side,
        problem: source === 'preset' ? p.problem : problem,
        mode,
        timer_minutes: timer,
      });
      await client.invalidateQueries({ queryKey: ['moots'] });
      router.replace({ pathname: '/moot/[id]', params: { id: r.id } });
    } catch (e) {
      Alert.alert('The hearing could not be created', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen edges={[]}>
      <Text variant="label">1. The problem</Text>
      <Segmented
        options={[
          { value: 'preset', label: 'Ready-made problem' },
          { value: 'own', label: 'My own problem' },
        ]}
        value={source}
        onChange={setSource}
      />
      {source === 'preset' ? (
        <View style={{ gap: 10 }}>
          {PRESET_PROBLEMS.map((p) => {
            const on = preset === p.id;
            return (
              <Pressable
                key={p.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => pickPreset(p.id)}
                style={{ borderWidth: 1, borderColor: on ? colors.goldDeep : colors.border, backgroundColor: on ? colors.accent : colors.card, borderRadius: radius.lg, padding: 14, gap: 4 }}>
                <Text variant="label">{p.title}</Text>
                <Text variant="small">{COURTS[p.court].label} · fictional scenario</Text>
                <Text variant="muted" numberOfLines={3}>{p.problem.replace('FICTIONAL MOOT PROBLEM. ', '')}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <Field placeholder="Short title (optional)" value={title} onChangeText={setTitle} maxLength={120} />
          <Field placeholder="Paste the facts and issues of your moot problem…" value={problem} onChangeText={setProblem} multiline maxLength={20000} style={{ minHeight: 180 }} hint={problem.trim().length < 80 ? 'At least a few sentences (80+ characters).' : undefined} />
          <Button title="Import a text file" icon="document-outline" variant="outline" size="sm" onPress={() => void importProblem()} style={{ alignSelf: 'flex-start' }} />
        </View>
      )}

      <Text variant="label" style={{ marginTop: 8 }}>2. Court</Text>
      <Segmented options={(Object.keys(COURTS) as Court[]).map((k) => ({ value: k, label: COURTS[k].label }))} value={court} onChange={pickCourt} />
      <Text variant="label">Proceeding</Text>
      <Segmented options={Object.entries(COURTS[court].proceedings).map(([k, p]) => ({ value: k, label: p.label }))} value={proceeding} onChange={pickProceeding} />
      <Text variant="label">You appear for</Text>
      <Segmented options={sidesFor(court, proceeding).map((s) => ({ value: s, label: s }))} value={side} onChange={setSide} />

      <Text variant="label" style={{ marginTop: 8 }}>3. How you’ll argue</Text>
      <Segmented
        options={[
          { value: 'text', label: 'Typed' },
          { value: 'voice', label: 'Spoken' },
        ]}
        value={mode}
        onChange={setMode}
      />
      <Text variant="label">Time limit</Text>
      <Segmented options={TIMER_OPTIONS.map((t) => ({ value: t as number | null, label: t ? `${t} min` : 'No timer' }))} value={timer} onChange={setTimer} />

      <Button title={busy ? 'Preparing the court…' : 'Enter the courtroom'} icon="hammer-outline" size="lg" loading={busy} disabled={source === 'own' && problem.trim().length < 80} onPress={() => void start()} style={{ marginTop: 12 }} />
    </Screen>
  );
}
