import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { money, priceInCents, shortDate, stamp } from './format';
import { LoadState, ResourcePage, useResource } from './resources';
import { useSession } from './store';
import { Button, Empty, Field, FilterBar, Heading, IconTile, Message, c, s } from './ui';

const panels = [['report', 'Bilan'], ['catalog', 'Catalogue'], ['capacity', 'Capacité']];
const periods = [[7, '7 jours'], [30, '30 jours'], [90, '90 jours']];

export function OperationsScreen() {
  const [panel, setPanel] = useState('report');
  const [days, setDays] = useState(7);
  const path = panel === 'report' ? '/operations/report?days=' + days : '/operations/' + panel;
  const resource = useResource(path);
  return <ResourcePage resource={resource}>
    <Heading title="Pilotage du pressing" />
    <FilterBar choices={panels} value={panel} onChange={setPanel} />
    {panel === 'report' && <FilterBar choices={periods} value={days} onChange={setDays} />}
    <LoadState resource={resource} />
    {resource.data && panel === 'report' && <Report report={resource.data} />}
    {resource.data && panel === 'catalog' && <EditCatalog items={resource.data} reload={resource.reload} />}
    {resource.data && panel === 'capacity' && <EditCapacity periods={resource.data} reload={resource.reload} />}
    {resource.data && <Button title="Actualiser" icon="refresh" secondary busy={resource.loading} onPress={resource.reload} />}
  </ResourcePage>;
}

function Report({ report }) {
  const receipts = report.revenue.reduce((sum, row) => sum + row.cents, 0);
  const totals = [
    ['Encaissé sur la période', money(receipts), 'cash-check'],
    ['Dépôts sur la période', String(report.orders), 'inbox-arrow-down-outline'],
    ['Reste à encaisser', money(report.outstanding), 'cash-clock'],
  ];
  return <>
    <Text style={s.muted}>Du {shortDate(report.start)} au {shortDate(report.end)}</Text>
    <View style={[s.row, { flexWrap: 'wrap', alignItems: 'stretch' }]}>
      {totals.map(([label, value, icon]) => <View key={label} style={[s.card, { flexGrow: 1, flexBasis: 138, gap: 7 }]}>
        <IconTile name={icon} size={35} />
        <Text style={s.section}>{value}</Text>
        <Text style={s.small}>{label}</Text>
      </View>)}
    </View>
    <View style={[s.card, { gap: 12 }]}>
      <Text style={s.section}>Règlements enregistrés</Text>
      {report.revenue.length ? report.revenue.map(row => <View key={row.method} style={s.spread}>
        <Text style={s.body}>{row.method === 'card' ? 'Carte bancaire' : 'Espèces'} ({row.count})</Text><Text style={[s.body, s.bold]}>{money(row.cents)}</Text>
      </View>) : <Text style={s.muted}>Aucun règlement sur cette période.</Text>}
    </View>
    <View style={[s.card, { gap: 12 }]}>
      <Text style={s.section}>Articles les plus déposés</Text>
      {report.volume.length ? report.volume.map(row => <View key={row.label} style={s.spread}>
        <Text style={s.body}>{row.label}</Text><Text style={[s.body, s.bold]}>{row.quantity}</Text>
      </View>) : <Text style={s.muted}>Aucun article du catalogue sur cette période.</Text>}
    </View>
  </>;
}

function EditCatalog({ items, reload }) {
  const { call } = useSession();
  const [id, setId] = useState('');
  const [price, setPrice] = useState('');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const selected = items.find(item => item.id === id);

  function begin(item) {
    setId(item.id);
    setPrice((item.cents / 100).toFixed(2).replace('.', ','));
    setActive(item.active);
    setFeedback(null);
  }
  async function save() {
    const cents = priceInCents(price);
    if (!Number.isInteger(cents) || cents < 1 || cents > 50000) {
      setFeedback({ error: true, text: 'Saisissez un prix compris entre 0,01 et 500 €.' });
      return;
    }
    setBusy(true);
    try {
      await call('/operations/catalog/' + id, { method: 'PATCH', body: { cents, active } });
      await reload();
      setId('');
      setFeedback({ text: 'Article mis à jour.' });
    } catch (error) { setFeedback({ error: true, text: error.message }); }
    finally { setBusy(false); }
  }
  return <>
    {feedback && <Message error={feedback.error}>{feedback.text}</Message>}
    {selected && <View style={[s.card, { gap: 12 }]}>
      <Text style={s.section}>{selected.label}</Text>
      <Field label="Prix par article (€)" value={price} keyboardType="decimal-pad" maxLength={8} editable={!busy} onChangeText={setPrice} />
      <FilterBar choices={[[true, 'Disponible'], [false, 'Masqué']]} value={active} disabled={busy} onChange={setActive} />
      <Button title="Enregistrer le tarif" busy={busy} onPress={save} />
      <Button title="Fermer" secondary disabled={busy} onPress={() => setId('')} />
    </View>}
    <View style={[s.card, { gap: 12 }]}>
      <Text style={s.section}>Tarifs et disponibilité</Text>
      {items.map(item => <View key={item.id} style={s.spread}>
        <View style={{ flex: 1 }}>
          <Text style={[s.body, s.bold]}>{item.label}</Text>
          <Text style={s.small}>{money(item.cents)} · {item.active ? 'Disponible' : 'Masqué'}</Text>
        </View>
        <Button title={'Modifier ' + item.label} secondary disabled={busy} onPress={() => begin(item)} />
      </View>)}
    </View>
  </>;
}

function EditCapacity({ periods: list, reload }) {
  const { call } = useSession();
  const [fields, setFields] = useState({});
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  useEffect(() => {
    setFields(Object.fromEntries(list.map(period => [period.slot, String(period.capacity)])));
  }, [list]);
  async function save() {
    if (!['morning', 'afternoon'].every(slot => /^\d{1,2}$/.test(fields[slot] || '') && Number(fields[slot]) <= 30)) {
      setFeedback({ error: true, text: 'Indiquez de 0 à 30 places par demi-journée.' });
      return;
    }
    setBusy(true);
    try {
      await call('/operations/capacity', { method: 'PATCH', body: { morning: Number(fields.morning), afternoon: Number(fields.afternoon) } });
      await reload();
      setFeedback({ text: 'Capacité mise à jour.' });
    } catch (error) { setFeedback({ error: true, text: error.message }); }
    finally { setBusy(false); }
  }
  return <View style={[s.card, { gap: 14 }]}>
    <Text style={s.section}>Places par demi-journée</Text>
    <Text style={s.muted}>Saisissez 0 pour fermer un créneau. Les rendez-vous déjà confirmés restent programmés.</Text>
    {feedback && <Message error={feedback.error}>{feedback.text}</Message>}
    {list.map(period => <Field key={period.slot} label={period.slot === 'morning' ? 'Places le matin' : 'Places l’après-midi'}
      value={fields[period.slot] ?? ''} onChangeText={value => setFields(previous => ({ ...previous, [period.slot]: value }))}
      keyboardType="number-pad" maxLength={2} editable={!busy} />)}
    <Button title="Enregistrer la capacité" busy={busy} onPress={save} />
  </View>;
}

const notificationTitles = {
  order_created: 'Votre dépôt est enregistré',
  order_1: 'Le traitement a commencé',
  order_2: 'Vos vêtements sont prêts',
  order_3: 'Votre commande a été retirée',
  payment: 'Règlement enregistré au comptoir',
  appointment_confirmed: 'Rendez-vous confirmé',
  appointment_rejected: 'Créneau refusé',
};

export function NotificationsScreen({ navigation }) {
  const { call } = useSession();
  const resource = useResource('/notifications');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const feed = resource.data;
  async function readAll() {
    setBusy(true);
    setError('');
    try {
      await call('/notifications/read', { method: 'POST', body: { through: feed.entries[0].id } });
      await resource.reload();
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  return <ResourcePage resource={resource} detail back={() => navigation.goBack()}>
    <Heading title="Notifications" subtitle={feed ? feed.unread + ' non lue(s)' : undefined} />
    <LoadState resource={resource} />
    {error ? <Message error>{error}</Message> : null}
    <View style={[s.row, { flexWrap: 'wrap' }]}>
      <Button title="Actualiser les notifications" icon="refresh" secondary onPress={resource.reload} busy={resource.loading} />
      {feed?.unread > 0 && <Button title="Tout marquer comme lu" icon="check-all" busy={busy} onPress={readAll} />}
    </View>
    {feed && (feed.entries.length ? feed.entries.map(event => <View key={event.id}
      style={[s.card, { gap: 8, borderLeftWidth: event.read ? 1 : 4, borderLeftColor: event.read ? c.border : c.blue }]}>
      <Text style={s.section}>{notificationTitles[event.kind]}</Text>
      <Text style={s.small}>{[event.reference, event.appointmentDate && shortDate(event.appointmentDate), stamp(event.created)].filter(Boolean).join(' · ')}</Text>
      <Button title={event.orderId ? 'Ouvrir le dépôt' : 'Mes rendez-vous'} secondary icon="arrow-right"
        onPress={() => event.orderId ? navigation.navigate('Détail et suivi', { id: event.orderId }) : navigation.navigate('Mes rendez-vous')} />
    </View>) : <Empty title="Aucune notification" text="Les mises à jour de vos commandes et demandes apparaîtront ici." icon="bell-outline" />)}
  </ResourcePage>;
}
