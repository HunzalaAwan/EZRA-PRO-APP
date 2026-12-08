import { useRouter } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { View } from 'react-native';

import { useAlerts } from '@/data/hooks';
import { useSession } from '@/state/session';
import { fonts, useTheme } from '@/theme';

import { Press } from './ui/Press';
import { Avatar } from './ui/primitives';
import { Txt } from './ui/Text';

/** The bell (with its unread count) and your account, top right of every main tab. */
export function HeaderActions() {
  const { c } = useTheme();
  const router = useRouter();
  const unread = useAlerts().data?.unread ?? 0;
  const name = useSession((s) => s.session?.user.name ?? '?');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Press
        haptic
        onPress={() => router.push('/alerts')}
        accessibilityLabel={unread ? `Alerts, ${unread} unread` : 'Alerts'}
        style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}>
        <Bell size={22} color={c.text} strokeWidth={1.75} />
        {unread > 0 ? (
          <View
            style={{
              position: 'absolute',
              top: 4,
              right: 4,
              minWidth: 20,
              height: 20,
              borderRadius: 10,
              paddingHorizontal: 4,
              backgroundColor: c.dangerFill,
              borderWidth: 2,
              borderColor: c.bg,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Txt variant="small" color="#FFFFFF" tabular style={{ fontSize: 11, lineHeight: 13, ...fonts.semibold }}>
              {unread > 9 ? '9+' : String(unread)}
            </Txt>
          </View>
        ) : null}
      </Press>
      <Press onPress={() => router.push('/settings')} accessibilityLabel="Account and settings">
        <Avatar name={name} size={36} />
      </Press>
    </View>
  );
}
