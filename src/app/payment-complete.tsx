import { Redirect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

// Paystack redirects here after checkout. On web this closes the popup;
// on mobile the auth session has already captured the redirect.
WebBrowser.maybeCompleteAuthSession();

export default function PaymentComplete() {
  return <Redirect href="/" />;
}
