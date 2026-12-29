import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { GarmentViewer } from './garments/GarmentViewer';
import { money } from './format';
import { LoadState, useResource } from './resources';
import { useSession } from './store';
import { CatalogPicker } from './services';
import { Brand, Button, Empty, Heading, Message, Page, s } from './ui';

export function GarmentScreen({ navigation, route }) {
  const resource = useResource('/catalog');
  const item = resource.data?.find(entry => entry.id === route.params?.id);
  return <Page>
    <Brand action={() => navigation.goBack()} actionLabel="Retour" actionIcon="arrow-left" />
    <LoadState resource={resource} />
    {item ? <>
      <Heading title={item.label} subtitle={item.group + ' · ' + money(item.cents) + ' par article'} />
      <GarmentViewer key={item.id} id={item.id} label={item.label} />
      <Button title="Ajouter à une estimation" icon="calculator-variant-outline" onPress={() => navigation.navigate('Estimation', { id: item.id })} />
    </> : resource.data && <Empty title="Article indisponible" text="Vérifiez les articles disponibles dans le catalogue." />}
  </Page>;
}

export function EstimateScreen({ navigation, route }) {
  const { session, call } = useSession();
  const resource = useResource('/catalog');
  const [selection, setSelection] = useState(() => route.params?.id ? { [route.params.id]: 1 } : {});
  const [estimate, setEstimate] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const selected = (resource.data ?? []).filter(item => selection[item.id] > 0);
  async function calculate() {
    setBusy(true);
    setError('');
    try {
      const result = await call('/estimates', { method: 'POST', body: {
        selection: selected.map(item => ({ id: item.id, quantity: selection[item.id] })),
      } });
      setEstimate(result);
    } catch (failure) {
      setError(failure.message);
      resource.reload();
    } finally {
      setBusy(false);
    }
  }
  return <Page>
    <Brand action={() => navigation.goBack()} actionLabel="Retour" actionIcon="arrow-left" />
    <Heading title="Estimer mon dépôt" subtitle="Composez votre panier. Le pressing confirmera le montant au dépôt." />
    <LoadState resource={resource} />
    {error ? <Message error>{error}</Message> : null}
    {resource.data?.length > 0 && <View style={[s.card, { gap: 16 }]}>
      <CatalogPicker catalog={resource.data} selection={selection} disabled={busy} onChange={(id, quantity) => {
        setSelection(previous => ({ ...previous, [id]: quantity }));
        setEstimate(null);
        setError('');
      }} />
      <Button title="Calculer mon estimation" icon="calculator-variant-outline" busy={busy} disabled={!selected.length} onPress={calculate} />
    </View>}
    {resource.data?.length === 0 && <Empty title="Aucun article disponible" text="Revenez consulter les tarifs du pressing." />}
    {estimate && <View style={[s.card, { gap: 12 }]}>
      <View style={s.spread}><Text style={s.section}>Total estimé</Text><Text style={s.section}>{money(estimate.cents)}</Text></View>
      <Text style={s.body}>{estimate.items}</Text>
      <Button title={session ? 'Préparer un rendez-vous' : 'Se connecter pour demander un créneau'} icon="calendar-plus"
        onPress={() => session ? navigation.navigate('Mes rendez-vous', { estimateNote: estimate.items }) : navigation.navigate('Connexion')} />
    </View>}
  </Page>;
}
