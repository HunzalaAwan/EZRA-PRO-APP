import { Linking, Platform } from 'react-native';

/**
 * Open the phone's Messages app with a text ready to send. Used until the
 * server can send texts itself; the person taps send in Messages.
 */
export async function openTextMessage(phone: string, body: string): Promise<boolean> {
  const to = phone.replace(/[^\d+]/g, '');
  // iOS reads the body after "&", Android after "?".
  const url = `sms:${to}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(body)}`;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
