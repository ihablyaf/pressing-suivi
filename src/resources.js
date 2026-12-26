import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSession } from './store';
import { Brand, Button, Message, Page, c } from './ui';

export function useResource(path) {
  const { call } = useSession();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const revision = useRef(0);
  const reload = useCallback(async () => {
    const current = ++revision.current;
    setLoading(true);
    setError('');
    try {
      const result = await call(path);
      if (revision.current === current) setData(result);
    } catch (failure) {
      if (revision.current === current) setError(failure.message);
    } finally {
      if (revision.current === current) setLoading(false);
    }
  }, [call, path]);
  useFocusEffect(useCallback(() => {
    reload();
    return () => { revision.current++; };
  }, [reload]));
  return { data, error, loading, reload, setData };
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
