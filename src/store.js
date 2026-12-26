import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { request } from './api';

const Session = createContext(null);
const key = 'pressing.session';
const getToken = () => Platform.OS === 'web' ? window.sessionStorage.getItem(key) : SecureStore.getItemAsync(key);
const setToken = token => Platform.OS === 'web' ? window.sessionStorage.setItem(key, token) : SecureStore.setItemAsync(key, token);
const clearToken = () => Platform.OS === 'web' ? window.sessionStorage.removeItem(key) : SecureStore.deleteItemAsync(key);

export function SessionProvider({ children }) {
  const [session, setSession] = useState(null);
  const [booting, setBooting] = useState(true);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    async function restore() {
      try {
        const token = await getToken();
        if (token) setSession({ token, user: await request('/me', { token }) });
      } catch (error) {
        if (error.status === 401) {
          await clearToken().catch(() => {});
          setNotice(error.message);
        } else {
          setNotice('La session n’a pas pu être restaurée. Vous pouvez vous reconnecter.');
        }
      } finally {
        setBooting(false);
      }
    }
    restore();
  }, []);

  async function signIn(mode, fields) {
    const next = await request('/auth/' + mode, { method: 'POST', body: fields });
    await setToken(next.token);
    setNotice('');
    setSession(next);
  }

  async function signOut() {
    await request('/auth/logout', { method: 'POST', token: session.token }).catch(() => {});
    try {
      await clearToken();
    } finally {
      setNotice('');
      setSession(null);
    }
  }

  const call = useCallback(async (path, options) => {
    try {
      return await request(path, { ...options, token: session?.token });
    } catch (error) {
      if (error.status === 401) {
        await clearToken().catch(() => {});
        setNotice(error.message);
        setSession(null);
      }
      throw error;
    }
  }, [session?.token]);

  return <Session.Provider value={{ session, booting, notice, signIn, signOut, call }}>{children}</Session.Provider>;
}

export const useSession = () => useContext(Session);
