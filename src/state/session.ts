/**
 * Who is signed in, and to which workspace.
 *
 * Live mode signs in with the same Supabase accounts as the web dashboard:
 * email + password, a 6-digit email code, or Google. Demo mode skips identity
 * and loads the seeded business.
 */
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { create } from 'zustand';

import { supabase } from '@/auth/supabase';
import { repo } from '@/data';
import { setUnauthorizedHandler, setWorkspaceId } from '@/data/api';
import { queryClient } from '@/data/query';
import type { Session } from '@/data/types';
import { env } from '@/lib/env';
import { kv } from '@/lib/storage';

type Status = 'booting' | 'signed_out' | 'signed_in';

interface SessionState {
  status: Status;
  session: Session | null;
  boot: () => Promise<void>;
  signInDemo: () => Promise<void>;
  signInPassword: (email: string, password: string) => Promise<void>;
  sendCode: (email: string) => Promise<void>;
  verifyCode: (email: string, code: string) => Promise<void>;
  signInGoogle: () => Promise<void>;
  switchWorkspace: (id: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const WORKSPACE_KEY = 'ezra.workspace';
const DEMO_KEY = 'ezra.demo.signedIn';

WebBrowser.maybeCompleteAuthSession();

function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'That email and password don’t match.';
  if (m.includes('email not confirmed')) return 'Confirm your email from the message we sent, then sign in.';
  if (m.includes('token has expired') || m.includes('invalid otp')) return 'That code has expired or is wrong. Send a new one.';
  if (m.includes('signups not allowed') || m.includes('user not found')) return 'No EZRA Pro account uses that email.';
  return message;
}

export const useSession = create<SessionState>()((set, get) => {
  async function load() {
    setWorkspaceId(kv.get(WORKSPACE_KEY));
    const session = await repo.session();
    setWorkspaceId(session.workspace.id);
    kv.set(WORKSPACE_KEY, session.workspace.id);
    set({ status: 'signed_in', session });
  }

  setUnauthorizedHandler(() => {
    if (get().status === 'signed_in') void get().signOut();
  });

  return {
    status: 'booting',
    session: null,

    async boot() {
      try {
        if (env.demo) {
          if (kv.get(DEMO_KEY) === '1') await load();
          else set({ status: 'signed_out' });
          return;
        }
        const { data } = await supabase!.auth.getSession();
        if (data.session) await load();
        else set({ status: 'signed_out' });
      } catch {
        set({ status: 'signed_out', session: null });
      }
    },

    async signInDemo() {
      kv.set(DEMO_KEY, '1');
      await load();
    },

    async signInPassword(email, password) {
      if (!supabase) return get().signInDemo();
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(friendly(error.message));
      await load();
    },

    async sendCode(email) {
      if (!supabase) return;
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: false },
      });
      if (error) throw new Error(friendly(error.message));
    },

    async verifyCode(email, code) {
      if (!supabase) return get().signInDemo();
      const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
      if (error) throw new Error(friendly(error.message));
      await load();
    },

    async signInGoogle() {
      if (!supabase) return get().signInDemo();
      const redirectTo = Linking.createURL('auth/callback');
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (error || !data.url) throw new Error(friendly(error?.message ?? 'Google sign-in isn’t available.'));
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') return;
      const code = Linking.parse(result.url).queryParams?.code;
      if (typeof code !== 'string') throw new Error('Google didn’t finish signing you in. Try again.');
      const exchanged = await supabase.auth.exchangeCodeForSession(code);
      if (exchanged.error) throw new Error(friendly(exchanged.error.message));
      await load();
    },

    async switchWorkspace(id) {
      setWorkspaceId(id);
      kv.set(WORKSPACE_KEY, id);
      queryClient.clear();
      const session = await repo.session();
      const chosen = session.workspaces.find((w) => w.id === id) ?? session.workspace;
      set({ session: { ...session, workspace: chosen } });
    },

    async signOut() {
      kv.remove(DEMO_KEY);
      kv.remove(WORKSPACE_KEY);
      setWorkspaceId(null);
      queryClient.clear();
      set({ status: 'signed_out', session: null });
      await supabase?.auth.signOut().catch(() => undefined);
    },
  };
});
