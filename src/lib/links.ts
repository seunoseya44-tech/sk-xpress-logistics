import * as Linking from 'expo-linking';

export const GUIDE_URL = 'https://admin.skxpress.com.ng/guide/';

/** Opens the illustrated user guide (a static page on the website). */
export function openGuide(section?: string) {
  return Linking.openURL(section ? `${GUIDE_URL}#${section}` : GUIDE_URL);
}
