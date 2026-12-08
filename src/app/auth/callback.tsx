import { Redirect } from 'expo-router';

/** Google sign-in returns here; the session store finishes the exchange. */
export default function AuthCallback() {
  return <Redirect href="/" />;
}
