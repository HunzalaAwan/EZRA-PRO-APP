import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Press, toast, Txt } from '@/components/ui';
import type { CallOutcome } from '@/data';
import { repo } from '@/data';
import { useLogCall } from '@/data/hooks';
import { fonts, useTheme, webSwitchThumb } from '@/theme';

const OUTCOMES: { value: CallOutcome; label: string }[] = [
  { value: 'answered', label: 'Question answered' },
  { value: 'changed', label: 'Booking changed' },
  { value: 'follow_up', label: 'Needs follow-up' },
  { value: 'new_booking', label: 'New booking' },
  { value: 'no_answer', label: 'No answer' },
];

function duration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m ? `${m} min ${s} s` : `${s} s`;
}

/** The "Log call" sheet that appears when you come back from a call. */
export default function CallLogSheet() {
  const { bookingId, name, phone, seconds } = useLocalSearchParams<{
    bookingId: string;
    name: string;
    phone: string;
    seconds: string;
  }>();
  const { c } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const log = useLogCall();
  const [outcome, setOutcome] = useState<CallOutcome>('answered');
  const [note, setNote] = useState('');
  const [recap, setRecap] = useState(repo.mode === 'demo');

  async function save() {
    try {
      await log.mutateAsync({
        bookingId,
        guestName: name,
        phone,
        outcome,
        note: note.trim(),
        emailRecap: recap,
      });
      toast.success(repo.mode === 'demo' ? 'Call saved to booking' : 'Call saved');
      router.back();
    } catch (e) {
      toast.error(e);
    }
  }

  return (
    <ScrollView
      style={{ backgroundColor: c.surface }}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
      keyboardShouldPersistTaps="handled">
      <View style={{ gap: 4 }}>
        <Txt variant="title2" accessibilityRole="header">
          Log call
        </Txt>
        <Txt variant="body" color="muted" tabular>
          {name} · {duration(Number(seconds) || 0)}
        </Txt>
      </View>

      <View style={{ gap: 12 }}>
        <Txt variant="label" color="text2">
          Outcome
        </Txt>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {OUTCOMES.map((o) => {
            const on = o.value === outcome;
            return (
              <Press
                key={o.value}
                haptic
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => setOutcome(o.value)}
                style={[
                  styles.chip,
                  on
                    ? { backgroundColor: c.inverse, borderColor: c.inverse }
                    : {
                        backgroundColor: c.surface,
                        borderColor: c.borderStrong,
                      },
                ]}>
                <Txt variant="label" color={on ? 'onInverse' : 'text'}>
                  {o.label}
                </Txt>
              </Press>
            );
          })}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Txt variant="label" color="text2" nativeID="note-label">
          Note
        </Txt>
        <TextInput
          accessibilityLabelledBy="note-label"
          value={note}
          onChangeText={setNote}
          multiline
          placeholder="What was agreed?"
          placeholderTextColor={c.faint}
          style={[
            styles.note,
            {
              borderColor: c.borderStrong,
              backgroundColor: c.bg,
              color: c.text,
            },
          ]}
        />
      </View>

      {repo.mode === 'demo' ? (
        <View style={styles.switchRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="label" style={{ fontSize: 15 }}>
              Email {name.split(' ')[0]} a recap
            </Txt>
            <Txt variant="caption" color="muted">
              Includes your note
            </Txt>
          </View>
          <Switch
            value={recap}
            onValueChange={setRecap}
            trackColor={{ true: c.primary, false: c.borderStrong }}
            thumbColor="#FFFFFF"
            {...webSwitchThumb}
            accessibilityLabel={`Email ${name} a recap`}
          />
        </View>
      ) : (
        <Txt variant="caption" color="muted">
          Call notes are saved on this phone only
        </Txt>
      )}

      <Button label="Save" loading={log.isPending} onPress={save} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingTop: 28, gap: 24 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 21,
    borderWidth: 1,
    justifyContent: 'center',
  },
  note: {
    minHeight: 96,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    ...fonts.regular,
    fontSize: 15,
    lineHeight: 21,
    textAlignVertical: 'top',
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
