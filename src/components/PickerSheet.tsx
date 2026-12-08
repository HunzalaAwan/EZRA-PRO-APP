import { Check } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, useTheme } from '@/theme';

import { Press } from './ui/Press';
import { Txt } from './ui/Text';

export interface PickerOption<K extends string> {
  key: K;
  label: string;
  detail?: string;
}

const ROW = 52;

/** A bottom sheet with one choice per row and a check on the current one. */
export function PickerSheet<K extends string>({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: PickerOption<K>[];
  selected: K | null;
  onSelect: (key: K) => void;
  onClose: () => void;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList<PickerOption<K>>>(null);
  const index = Math.max(0, options.findIndex((o) => o.key === selected));

  useEffect(() => {
    if (!visible || index < 3) return;
    const t = setTimeout(() => list.current?.scrollToIndex({ index: Math.max(0, index - 2), animated: false }), 30);
    return () => clearTimeout(t);
  }, [visible, index]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: c.surface, paddingBottom: insets.bottom + 8 }]}>
        <View style={[styles.grabber, { backgroundColor: c.borderStrong }]} />
        <View style={styles.head}>
          <Txt variant="heading" accessibilityRole="header">
            {title}
          </Txt>
          <Press onPress={onClose} style={styles.done} accessibilityLabel="Done">
            <Txt variant="label" color="primaryInk">
              Done
            </Txt>
          </Press>
        </View>
        <FlatList
          ref={list}
          data={options}
          keyExtractor={(o) => o.key}
          style={{ maxHeight: ROW * 7.5 }}
          getItemLayout={(_d, i) => ({ length: ROW, offset: ROW * i, index: i })}
          onScrollToIndexFailed={() => undefined}
          renderItem={({ item, index: i }) => {
            const on = item.key === selected;
            return (
              <Press
                haptic
                onPress={() => onSelect(item.key)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.divider }]}>
                <View style={{ flex: 1 }}>
                  <Txt variant={on ? 'bodyStrong' : 'body'} color={on ? 'primaryInk' : 'text'} style={{ fontSize: 16 }}>
                    {item.label}
                  </Txt>
                  {item.detail ? (
                    <Txt variant="caption" color="muted">
                      {item.detail}
                    </Txt>
                  ) : null}
                </View>
                {on ? <Check size={20} color={c.primaryInk} strokeWidth={2.4} /> : null}
              </Press>
            );
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(14,10,25,0.4)' },
  sheet: { borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, paddingHorizontal: 20 },
  grabber: { width: 36, height: 5, borderRadius: 3, alignSelf: 'center', marginTop: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  done: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' },
  row: { height: ROW, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
