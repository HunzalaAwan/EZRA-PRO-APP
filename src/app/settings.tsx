import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { useRouter } from 'expo-router';
import { BellRing, Building2, Check, ExternalLink, LifeBuoy, LogOut, Moon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Alert as NativeAlert, StyleSheet, View } from 'react-native';

import { ActionRow, Avatar, Card, GroupLabel, NavBar, Pill, Screen, Segmented, toast, Txt } from '@/components/ui';
import { repo } from '@/data';
import { env } from '@/lib/env';
import { pushStatus, type PushStatus } from '@/lib/push';
import { usePreferences } from '@/state/preferences';
import { useSession } from '@/state/session';
import { useTheme } from '@/theme';

const ROLE: Record<string, string> = {
  owner: 'Owner',
  admin: 'Admin',
  manager: 'Manager',
  staff: 'Staff',
  guide: 'Guide',
  viewer: 'Viewer',
};

export default function Settings() {
  const { c } = useTheme();
  const router = useRouter();
  const { session, switchWorkspace, signOut } = useSession();
  const prefs = usePreferences();
  const [push, setPush] = useState<PushStatus | null>(null);
  const [switching, setSwitching] = useState<string | null>(null);

  useEffect(() => {
    pushStatus().then(setPush).catch(() => setPush('undetermined'));
  }, []);

  if (!session) return null;

  async function changeWorkspace(id: string) {
    if (id === session!.workspace.id) return;
    setSwitching(id);
    try {
      await switchWorkspace(id);
      toast.success('Workspace switched');
      router.dismissTo('/');
    } catch (e) {
      toast.error(e);
    } finally {
      setSwitching(null);
    }
  }

  function confirmSignOut() {
    NativeAlert.alert('Sign out of EZRA Pro?', 'This phone will stop getting alerts.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);
  }

  return (
    <Screen header={<NavBar title="Settings" />} contentStyle={{ gap: 16, paddingTop: 4 }}>
      <Card style={styles.profile}>
        <Avatar name={session.user.name} size={56} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="heading" numberOfLines={1}>
            {session.user.name}
          </Txt>
          <Txt variant="caption" color="muted" numberOfLines={1}>
            {session.user.email}
          </Txt>
        </View>
        <Pill label={ROLE[session.user.role] ?? session.user.role} />
      </Card>
      {repo.mode === 'demo' ? (
        <Txt variant="caption" color="muted" style={{ marginHorizontal: 4 }}>
          Sample data. Changes reset when the app restarts.
        </Txt>
      ) : null}

      {session.workspaces.length > 1 ? (
        <>
          <GroupLabel>Workspace</GroupLabel>
          <Card padded={false}>
            {session.workspaces.map((w, i) => (
              <ActionRow
                key={w.id}
                icon={Building2}
                tone={w.id === session.workspace.id ? 'primary' : 'neutral'}
                title={w.name}
                subtitle={switching === w.id ? 'Switching…' : undefined}
                divider={i < session.workspaces.length - 1}
                onPress={() => void changeWorkspace(w.id)}
                trailing={w.id === session.workspace.id ? <Check size={20} color={c.primaryInk} strokeWidth={2.4} /> : undefined}
              />
            ))}
          </Card>
        </>
      ) : null}

      <GroupLabel>Alerts</GroupLabel>
      <Card padded={false}>
        <ActionRow
          icon={BellRing}
          tone="primary"
          title="Notifications"
          subtitle={`${push === 'granted' ? 'Push on' : 'Push off'}${prefs.quietHours.enabled ? ', quiet hours on' : ''}`}
          chevron
          onPress={() => router.push('/notification-settings')}
        />
      </Card>

      <GroupLabel>Appearance</GroupLabel>
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Moon size={18} color={c.text2} />
          <Txt variant="bodyStrong">Theme</Txt>
        </View>
        <Segmented
          value={prefs.theme}
          onChange={prefs.setTheme}
          options={[
            { value: 'system', label: 'Automatic' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
      </Card>

      <Card padded={false}>
        <ActionRow icon={ExternalLink} tone="neutral" title="Web dashboard" chevron divider onPress={() => WebBrowser.openBrowserAsync(`${env.webUrl}/dashboard`)} />
        <ActionRow icon={LifeBuoy} tone="neutral" title="Help centre" chevron divider onPress={() => WebBrowser.openBrowserAsync(`${env.webUrl}/help`)} />
        <ActionRow icon={LogOut} tone="danger" title="Sign out" onPress={confirmSignOut} />
      </Card>

      <Txt variant="caption" color="faint" align="center">
        EZRA Pro {Constants.expoConfig?.version ?? ''} · {repo.mode === 'demo' ? 'Demo data' : 'Connected'}
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});
