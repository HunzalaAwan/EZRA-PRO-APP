import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Logo } from '@/components/Logo';
import { Button, Press, toast, Txt } from '@/components/ui';
import { env } from '@/lib/env';
import { useSession } from '@/state/session';
import { fonts, radius, useTheme } from '@/theme';

type Mode = 'password' | 'code-request' | 'code-verify';

export default function SignIn() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { signInPassword, sendCode, verifyCode, signInGoogle, signInDemo } = useSession();
  const [mode, setMode] = useState<Mode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(null);
    }
  }

  const input = [styles.input, { borderColor: c.borderStrong, backgroundColor: c.surface, color: c.text }];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled">
        <Logo size={46} />

        <View style={{ gap: 12 }}>
          <Txt variant="display" accessibilityRole="header">
            Sign in to EZRA Pro
          </Txt>
          <Txt variant="body" color="text2" style={{ fontSize: 16, lineHeight: 24 }}>
            Use the same account as the web dashboard
          </Txt>
        </View>

        {env.demo ? (
          <View style={{ gap: 12 }}>
            <Button label="Open demo business" loading={busy === 'demo'} onPress={() => run('demo', signInDemo)} />
            <Txt variant="caption" color="muted" align="center">
              No server is set up for this build. Add your API and Supabase settings to .env to sign in.
            </Txt>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            <Press
              onPress={() => run('google', signInGoogle)}
              disabled={busy !== null}
              accessibilityLabel="Continue with Google"
              style={[styles.oauth, { borderColor: c.borderStrong, backgroundColor: c.surface }]}>
              <GoogleG />
              <Txt variant="heading" style={{ fontSize: 16 }}>
                {busy === 'google' ? 'Opening Google…' : 'Continue with Google'}
              </Txt>
            </Press>

            <View style={styles.or} accessibilityElementsHidden>
              <View style={[styles.rule, { backgroundColor: c.borderStrong }]} />
              <Txt variant="small" color="muted">
                or
              </Txt>
              <View style={[styles.rule, { backgroundColor: c.borderStrong }]} />
            </View>

            <View style={{ gap: 8 }}>
              <Txt variant="small" color="text2" nativeID="email-label">
                Email
              </Txt>
              <TextInput
                accessibilityLabelledBy="email-label"
                value={email}
                onChangeText={setEmail}
                placeholder="you@business.com"
                placeholderTextColor={c.faint}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                editable={mode !== 'code-verify'}
                style={input}
              />
            </View>

            {mode === 'password' ? (
              <>
                <View style={{ gap: 8 }}>
                  <Txt variant="small" color="text2" nativeID="password-label">
                    Password
                  </Txt>
                  <TextInput
                    accessibilityLabelledBy="password-label"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoComplete="password"
                    textContentType="password"
                    onSubmitEditing={() => run('password', () => signInPassword(email, password))}
                    style={input}
                  />
                </View>
                <Button
                  label="Sign in"
                  loading={busy === 'password'}
                  disabled={!email || !password}
                  onPress={() => run('password', () => signInPassword(email, password))}
                />
                <Press onPress={() => setMode('code-request')} style={styles.link}>
                  <Txt variant="label" color="primaryInk">
                    Sign in with an email code
                  </Txt>
                </Press>
              </>
            ) : null}

            {mode === 'code-request' ? (
              <>
                <Button
                  label="Send code"
                  loading={busy === 'send'}
                  disabled={!email.includes('@')}
                  onPress={() =>
                    run('send', async () => {
                      await sendCode(email);
                      setMode('code-verify');
                      toast.success(`Code sent to ${email.trim()}`);
                    })
                  }
                />
                <Press onPress={() => setMode('password')} style={styles.link}>
                  <Txt variant="label" color="primaryInk">
                    Sign in with password
                  </Txt>
                </Press>
              </>
            ) : null}

            {mode === 'code-verify' ? (
              <>
                <View style={{ gap: 8 }}>
                  <Txt variant="small" color="text2" nativeID="code-label">
                    Verification code
                  </Txt>
                  <TextInput
                    accessibilityLabelledBy="code-label"
                    value={code}
                    onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 8))}
                    keyboardType="number-pad"
                    autoComplete="one-time-code"
                    textContentType="oneTimeCode"
                    autoFocus
                    style={[input, { ...fonts.bold, fontSize: 24, letterSpacing: 8, textAlign: 'center' }]}
                  />
                </View>
                <Button label="Sign in" loading={busy === 'verify'} disabled={code.length < 6} onPress={() => run('verify', () => verifyCode(email, code))} />
                <Press onPress={() => setMode('code-request')} style={styles.link}>
                  <Txt variant="label" color="primaryInk">
                    Resend code
                  </Txt>
                </Press>
              </>
            ) : null}
          </View>
        )}

        <View style={{ flex: 1 }} />
        <Press onPress={() => WebBrowser.openBrowserAsync(`${env.webUrl}/signup`)} style={styles.link} accessibilityRole="link">
          <Txt variant="caption" color="muted" align="center" style={{ fontSize: 14 }}>
            New to EZRA Pro? <Txt variant="label" color="primaryInk">Create an account</Txt>
          </Txt>
        </Press>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function GoogleG() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z" />
      <Path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
      <Path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z" />
      <Path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24, gap: 32 },
  input: { height: 54, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, ...fonts.regular, fontSize: 16 },
  oauth: { height: 56, borderRadius: radius.button, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  or: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rule: { flex: 1, height: 1 },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
