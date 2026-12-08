import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme, type Tone } from '@/theme';

import { Press } from './Press';
import { IconTile } from './primitives';
import { Txt } from './Text';

export interface ActionRowProps {
  icon?: LucideIcon;
  tone?: Tone;
  leading?: ReactNode;
  title: string;
  subtitle?: string;
  meta?: string;
  trailing?: ReactNode;
  chevron?: boolean;
  unread?: boolean;
  onPress?: () => void;
  divider?: boolean;
  children?: ReactNode;
}

/** Tinted icon · title · one line of context · an action or chevron. */
export function ActionRow({ icon, tone = 'primary', leading, title, subtitle, meta, trailing, chevron, unread, onPress, divider, children }: ActionRowProps) {
  const { c } = useTheme();
  const body = (
    <View style={[styles.row, divider && { borderBottomWidth: 1, borderBottomColor: c.divider }]}>
      {leading ?? (icon ? <IconTile icon={icon} tone={tone} /> : null)}
      <View style={styles.text}>
        <View style={styles.titleLine}>
          <Txt variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
            {title}
          </Txt>
          {meta ? (
            <Txt variant="small" color={unread ? 'text' : 'muted'} tabular>
              {meta}
            </Txt>
          ) : null}
        </View>
        {subtitle ? (
          <Txt variant="caption" color="text2" numberOfLines={2} style={{ fontSize: 14, lineHeight: 20 }}>
            {subtitle}
          </Txt>
        ) : null}
        {children}
      </View>
      {trailing}
      {unread ? <View accessibilityLabel="Unread" style={[styles.dot, { backgroundColor: c.primary }]} /> : null}
      {chevron ? <ChevronRight size={18} color={c.faint} strokeWidth={1.75} /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Press onPress={onPress} pressedOpacity={0.65} accessibilityLabel={[title, subtitle].filter(Boolean).join(', ')}>
      {body}
    </Press>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16, minHeight: 64 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  titleLine: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, alignSelf: 'flex-start', marginTop: 6 },
});
