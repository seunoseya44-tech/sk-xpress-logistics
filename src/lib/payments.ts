import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { errorMessage, supabase } from './supabase';

export type PayPurpose = 'delivery' | 'bike_order' | 'due';
export type PayResult = { ok: true } | { ok: false; message: string };

/**
 * Opens Paystack checkout for a delivery, bike order or due.
 * The amount is decided on the server (paystack-init); the app only says what is being paid for.
 * Success is confirmed by paystack-verify / the webhook, never by the app itself.
 */
export async function payWithPaystack(purpose: PayPurpose, id: string): Promise<PayResult> {
  const callbackUrl = Linking.createURL('payment-complete');

  const { data, error } = await supabase.functions.invoke<{ authorization_url: string; reference: string }>(
    'paystack-init',
    { body: { purpose, id, callback_url: callbackUrl } },
  );
  if (error || !data) return { ok: false, message: await errorMessage(error) };

  await WebBrowser.openAuthSessionAsync(data.authorization_url, callbackUrl);

  // Whether the browser closed via redirect or the user closed it, ask the server.
  const verify = await supabase.functions.invoke<{ status: string }>('paystack-verify', {
    body: { reference: data.reference },
  });
  if (verify.error) return { ok: false, message: await errorMessage(verify.error) };
  if (verify.data?.status === 'success') return { ok: true };

  return {
    ok: false,
    message:
      verify.data?.status === 'abandoned'
        ? 'Payment was not completed.'
        : 'We could not confirm this payment yet. If you were debited, it will update shortly.',
  };
}
