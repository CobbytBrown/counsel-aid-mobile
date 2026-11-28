import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, View } from 'react-native';

import { Button, Field, Text } from './ui';
import { radius } from '@/lib/theme';
import { useTheme } from '@/providers/theme-provider';

/** Cross-platform single-field prompt (Alert.prompt only exists on iOS). */
export function PromptDialog({
  visible,
  title,
  initialValue = '',
  confirmLabel = 'Save',
  maxLength,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  initialValue?: string;
  confirmLabel?: string;
  maxLength?: number;
  onCancel: () => void;
  onConfirm: (value: string) => void | Promise<void>;
}) {
  const { colors } = useTheme();
  // Callers remount the dialog (via `key`) for each prompt, so the initial value is read once.
  const [value, setValue] = useState(initialValue);
  const [busy, setBusy] = useState(false);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable onPress={onCancel} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 24 }}>
          <Pressable onPress={() => {}} style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, gap: 14 }}>
            <Text variant="heading">{title}</Text>
            <Field value={value} onChangeText={setValue} autoFocus maxLength={maxLength} />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
              <Button title="Cancel" variant="ghost" onPress={onCancel} />
              <Button
                title={confirmLabel}
                loading={busy}
                disabled={!value.trim()}
                onPress={async () => {
                  setBusy(true);
                  try {
                    await onConfirm(value);
                  } finally {
                    setBusy(false);
                  }
                }}
              />
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
