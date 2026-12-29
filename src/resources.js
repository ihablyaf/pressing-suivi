import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSession } from './store';
import { Brand, Button, Message, Page, c } from './ui';

export function useResource(path) {
  const { call } = useSession();
  const [state, setState] = useState({ path: null, data: null, error: '', loading: false });
  const revision = useRef(0);
  const reload = useCallback(async () => {
    if (!path) return;
    const current = ++revision.current;
    setState(previous => ({ path, data: previous.path === path ? previous.data : null, error: '', loading: true }));
    try {
      const result = await call(path);
      if (revision.current === current) setState({ path, data: result, error: '', loading: false });
    } catch (failure) {
      if (revision.current === current) setState(previous => ({ ...previous, error: failure.message, loading: false }));
    }
  }, [call, path]);
  useFocusEffect(useCallback(() => {
    reload();
    return () => { revision.current++; };
  }, [reload]));
  const setData = update => setState(previous => previous.path === path
    ? { ...previous, data: typeof update === 'function' ? update(previous.data) : update }
    : previous);
  return state.path === path ? { ...state, reload, setData } : { data: null, error: '', loading: Boolean(path), reload, setData };
}

export function LoadState({ resource }) {
  return <>
    {resource.loading && !resource.data && <ActivityIndicator color={c.blue} accessibilityLabel="Chargement" />}
    {resource.error ? <><Message error>{resource.error}</Message><Button title="Réessayer" onPress={resource.reload} secondary /></> : null}
  </>;
}

export function ResourcePage({ resource, children, detail = false, back }) {
  const { signOut } = useSession();
  return <Page tab={!detail} refreshing={resource.loading} refresh={resource.reload}>
    <Brand action={back || signOut} actionIcon={back ? 'arrow-left' : 'logout'} actionLabel={back ? 'Retour' : 'Se déconnecter'} />
    {children}
  </Page>;
}
