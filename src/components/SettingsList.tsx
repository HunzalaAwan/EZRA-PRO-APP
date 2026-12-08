import { ChevronRight } from 'lucide-react-native';
import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { useTheme, webSwitchThumb } from '@/theme';

import { Press } from './ui/Press';
import { Txt } from './ui/Text';

/**
 * Plain grouped rows, the way the phone's own Settings app lays them out:
 * a small label above, a white group, hairlines between rows, a footnote below.
 */
export function SettingsGroup({ title, footer, children }: { title?: string; footer?: string; children: ReactNode }) {
  const { c } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={{ gap: 8 }}>
      {title ? (
        <Txt variant="overline" color="muted" style={styles.title} accessibilityRole="header">
          {title}
        </Txt>
      ) : null}
      <View style={[styles.group, { backgroundColor: c.surface, borderColor: c.border }]}>
        {rows.map((row, i) => (
          <Fragment key={row.key ?? i}>
            {i > 0 ? <View style={[styles.hairline, { backgroundColor: c.divider }]} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
      {footer ? (
        <Txt variant="caption" color="muted" style={styles.footer}>
          {footer}
        </Txt>
      ) : null}
    </View>
  );
}

/** Label on the left; a value and chevron, or anything, on the right. */
export function SettingsRow({
  label,
  detail,
  value,
  onPress,
  action,
  right,
  chevron = Boolean(onPress) && !action,
}: {
  label: string;
  detail?: string;
  value?: string;
  onPress?: () => void;
  /** A tappable command row ("Send a test"), drawn in the accent colour. */
  action?: boolean;
  right?: ReactNode;
  chevron?: boolean;
}) {
  const { c } = useTheme();
  const body = (
    <View style={styles.row}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Txt variant="body" color={action ? 'primaryInk' : 'text'} style={{ fontSize: 16 }}>
          {label}
        </Txt>
        {detail ? (
          <Txt variant="caption" color="muted">
            {detail}
          </Txt>
        ) : null}
      </View>
      {value ? (
        <Txt variant="body" color="muted" numberOfLines={1} style={{ fontSize: 16, maxWidth: '55%', textAlign: 'right' }}>
          {value}
        </Txt>
      ) : null}
      {right}
      {chevron ? <ChevronRight size={18} color={c.faint} /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Press onPress={onPress} pressedOpacity={0.55} accessibilityLabel={[label, value].filter(Boolean).join(', ')}>
      {body}
    </Press>
  );
}

export function SettingsSwitch({
  label,
  detail,
  value,
  onChange,
  disabled,
}: {
  label: string;
  detail?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const { c } = useTheme();
  return (
    <SettingsRow
      label={label}
      detail={detail}
      right={
        <Switch
          value={value}
          onValueChange={onChange}
          disabled={disabled}
          trackColor={{ true: c.primary, false: c.borderStrong }}
          thumbColor="#FFFFFF"
          {...webSwitchThumb}
          accessibilityLabel={label}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  title: { marginHorizontal: 16 },
  footer: { marginHorizontal: 16 },
  group: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  hairline: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  row: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
});
