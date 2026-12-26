import Constants from 'expo-constants';
import { Platform } from 'react-native';

const metroHost = Constants.expoConfig?.hostUri?.split(':')[0];
const webPreview = Platform.OS === 'web' && !__DEV__;
const defaultHost = Platform.OS === 'web' ? 'localhost' : metroHost || (Platform.OS === 'android' ? '10.0.2.2' : 'localhost');
const base = (process.env.EXPO_PUBLIC_API_URL || (webPreview ? '' : 'http://' + defaultHost + ':4100')).replace(/\/$/, '');

export async function request(path, { token, method = 'GET', body } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(base + '/api' + path, {
      method,
      signal: controller.signal,
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 204) return null;
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw Object.assign(new Error(data?.message || 'La requête a échoué.'), { status: response.status });
    }
    if (data === null) throw new Error('La réponse du serveur est illisible.');
    return data;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Le serveur met trop de temps à répondre. Réessayez.');
    if (error instanceof TypeError) throw new Error('Serveur inaccessible. Vérifiez votre connexion et réessayez.');
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
