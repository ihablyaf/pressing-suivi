import React, { useEffect, useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { localDate, money, shortDate, stamp } from './format';
import { LoadState, ResourcePage, useResource } from './resources';
import { useSession } from './store';
import { Brand, Button, Empty, Field, FilterBar, Heading, Hero, Icon, IconTile, Message, Page, c, s } from './ui';

const groupLabels = ['Quotidien', 'Tenues habillées', 'Vestes et manteaux'];

export function PublicHomeScreen({ navigation }) {
  const { width } = useWindowDimensions();
  const columns = width >= 680;
  return <Page>
    <Brand />
    <Hero title="Votre pressing, à portée de main" icon="hanger"
      text="Consultez les tarifs, préparez votre dépôt et retrouvez vos vêtements quand ils sont prêts.">
      <Button title="Se connecter" icon="arrow-right" light onPress={() => navigation.navigate('Connexion')} />
    </Hero>
    <View style={{ flexDirection: columns ? 'row' : 'column', gap: 12 }}>
      <View style={[s.card, { flex: 1, gap: 12 }]}>
        <IconTile name="tag-outline" />
        <Text style={s.section}>Nos tarifs</Text>
        <Text style={s.muted}>Explorez les vêtements en 3D et estimez le prix de votre dépôt.</Text>
        <Button title="Voir les tarifs" secondary onPress={() => navigation.navigate('Tarifs')} />
      </View>
      <View style={[s.card, { flex: 1, gap: 12 }]}>
        <IconTile name="calendar-check-outline" fill="#DEF6E8" color="#16694F" />
        <Text style={s.section}>Préparez votre dépôt</Text>
        <Text style={s.muted}>Créez un compte pour proposer un créneau et suivre vos commandes.</Text>
        <Button title="Créer un compte" secondary onPress={() => navigation.navigate('Connexion', { mode: 'register' })} />
      </View>
    </View>
  </Page>;
}

export function CatalogScreen({ navigation }) {
  const resource = useResource('/catalog');
  return <Page refresh={resource.reload} refreshing={resource.loading}>
    <Brand action={() => navigation.goBack()} actionIcon="arrow-left" actionLabel="Retour" />
    <Heading title="Tarifs du pressing" subtitle="Prix en euros par vêtement." />
    <Button title="Estimer mon dépôt" icon="calculator-variant-outline" onPress={() => navigation.navigate('Estimation')} />
    <LoadState resource={resource} />
    {resource.data?.length === 0 && <Empty title="Aucun article disponible" text="Revenez consulter les tarifs du pressing." />}
    {resource.data && groupLabels.filter(group => resource.data.some(item => item.group === group)).map(group => <View key={group} style={[s.card, { gap: 15 }]}>
      <Text style={s.section}>{group}</Text>
      {resource.data.filter(item => item.group === group).map(item => <Pressable key={item.id} accessibilityRole="button"
        accessibilityLabel={'Voir ' + item.label + ' en 3D'} onPress={() => navigation.navigate('Vêtement 3D', { id: item.id })} style={[s.spread, { minHeight: 44 }]}>
        <View style={[s.row, { flex: 1 }]}><IconTile name={item.icon} size={34} /><Text style={[s.body, { flexShrink: 1 }]}>{item.label}</Text></View>
        <View style={s.row}><Text style={[s.body, s.bold]}>{money(item.cents)}</Text><Icon name="cube-outline" color={c.blue} size={18} /></View>
      </Pressable>)}
    </View>)}
  </Page>;
}

export function CatalogPicker({ catalog, selection, onChange, disabled }) {
  return <View style={{ gap: 11 }}>
    {catalog.map(item => {
      const count = selection[item.id] || 0;
      return <View key={item.id} style={[s.spread, { gap: 6 }]}>
        <View style={{ flex: 1 }}><Text style={[s.body, s.bold]}>{item.label}</Text><Text style={s.small}>{money(item.cents)} / pièce</Text></View>
        <View style={[s.row, { gap: 5 }]}>
          <QuantityButton label={'Retirer ' + item.label} icon="minus" disabled={disabled || count === 0} press={() => onChange(item.id, count - 1)} />
          <Text accessibilityLabel={item.label + ', quantité ' + count} style={[s.body, { minWidth: 25, textAlign: 'center' }]}>{count}</Text>
          <QuantityButton label={'Ajouter ' + item.label} icon="plus" disabled={disabled || count >= 20} press={() => onChange(item.id, count + 1)} />
        </View>
      </View>;
    })}
    <View style={[s.spread, { paddingTop: 11, borderTopWidth: 1, borderColor: c.border }]}>
      <Text style={s.section}>Total</Text>
      <Text style={[s.section, { color: c.blue }]}>{money(catalog.reduce((sum, item) => sum + item.cents * (selection[item.id] || 0), 0))}</Text>
    </View>
  </View>;
}

function QuantityButton({ label, icon, disabled, press }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={press}
    style={{ backgroundColor: c.blueLight, opacity: disabled ? 0.45 : 1, borderRadius: 11, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
    <Icon name={icon} color={c.blue} size={19} />
  </Pressable>;
}

const appointmentStates = {
  pending: ['À confirmer', '#FFF2DC', '#87510D'],
  confirmed: ['Confirmée', '#DEF6E8', '#16694F'],
  rejected: ['Refusée', c.redFill, c.red],
  cancelled: ['Annulée', '#EDF0F4', c.muted],
  completed: ['Dépôt enregistré', c.blueLight, c.blue],
};
const appointmentFilters = [['all', 'Toutes'], ['pending', 'À confirmer'], ['confirmed', 'Confirmées']];

export function AppointmentsScreen({ navigation, route }) {
  const { session, call } = useSession();
  const staff = session.user.role === 'staff';
  const resource = useResource('/appointments');
  const [filter, setFilter] = useState('all');
  const [date, setDate] = useState(() => localDate(new Date(Date.now() + 86400000)));
  const [slot, setSlot] = useState('morning');
  const [note, setNote] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState('');
  const [feedback, setFeedback] = useState(null);
  const availability = useResource(!staff && showForm && /^\d{4}-\d{2}-\d{2}$/.test(date) ? '/availability?date=' + date : null);
  const options = availability.data?.filter(period => period.remaining > 0).map(period => [
    period.slot, (period.slot === 'morning' ? 'Matin' : 'Après-midi') + ' (' + period.remaining + ')',
  ]) ?? [];
  const canSubmit = options.some(([id]) => id === slot) && note.trim().length > 0 && !availability.loading && !availability.error;
  useEffect(() => {
    if (!staff && route.params?.estimateNote) {
      setNote(route.params.estimateNote);
      setShowForm(true);
      navigation.setParams({ estimateNote: undefined });
    }
  }, [staff, route.params?.estimateNote, navigation]);

  async function perform(key, path, options, message) {
    setBusy(key);
    setFeedback(null);
    try {
      await call(path, options);
      setFeedback({ text: message });
      await resource.reload();
      return true;
    } catch (error) {
      setFeedback({ text: error.message, error: true });
      return false;
    } finally {
      setBusy('');
    }
  }
  async function submit() {
    if (await perform('new', '/appointments', { method: 'POST', body: { date, slot, note } }, 'Votre demande a été envoyée.')) {
      setShowForm(false);
      setNote('');
    }
  }
  function update(row, status) {
    return perform(row.id, '/appointments/' + row.id, { method: 'PATCH', body: { status } }, 'Demande mise à jour.');
  }

  const appointments = (resource.data || []).filter(row => filter === 'all' || row.status === filter);
  return <ResourcePage resource={resource} detail={!staff} back={staff ? undefined : () => navigation.goBack()}>
    <Heading title={staff ? 'Demandes de dépôt' : 'Mes rendez-vous'} subtitle={staff ? 'Confirmez les créneaux avant l’arrivée des clients.' : 'Proposez un créneau pour déposer vos vêtements.'} />
    {feedback && <Message error={feedback.error}>{feedback.text}</Message>}
    {!staff && (showForm ? <View style={[s.card, { gap: 12 }]}>
      <Field label="Date souhaitée (AAAA-MM-JJ)" icon="calendar-outline" value={date} onChangeText={setDate} maxLength={10} editable={!busy} />
      <FilterBar choices={[[localDate(), 'Aujourd’hui'], [localDate(new Date(Date.now() + 86400000)), 'Demain']]}
        value={date} onChange={setDate} disabled={Boolean(busy)} />
      <Text style={[s.body, s.bold]}>Créneau souhaité</Text>
      <LoadState resource={availability} />
      {availability.data && (options.length ? <FilterBar choices={options} value={slot} onChange={setSlot} disabled={Boolean(busy)} />
        : <Message>Aucune place à cette date.</Message>)}
      <Field label="Vêtements à déposer" placeholder="Ex. 3 chemises et une robe" value={note} onChangeText={setNote} multiline maxLength={300} editable={!busy} />
      <Button title="Envoyer la demande" icon="calendar-check" onPress={submit} busy={busy === 'new'} disabled={Boolean(busy) || !canSubmit} />
      <Button title="Fermer le formulaire" secondary disabled={Boolean(busy)} onPress={() => setShowForm(false)} />
    </View> : <Button title="Demander un créneau" icon="calendar-plus" onPress={() => setShowForm(true)} />)}
    {staff && <FilterBar choices={appointmentFilters} value={filter} onChange={setFilter} />}
    <Button title="Actualiser les demandes" icon="refresh" secondary onPress={resource.reload} busy={resource.loading} disabled={Boolean(busy)} />
    <LoadState resource={resource} />
    {resource.data && (appointments.length ? <View style={{ gap: 10 }}>
      {appointments.map(row => {
        const [label, fill, ink] = appointmentStates[row.status];
        return <View key={row.id} style={[s.card, { gap: 11 }]}>
          <View style={[s.spread, { flexWrap: 'wrap' }]}>
            <View style={s.row}><IconTile name="calendar-outline" size={36} /><Text style={[s.body, s.bold]}>{shortDate(row.date)} · {row.slot === 'morning' ? 'Matin' : 'Après-midi'}</Text></View>
            <Text style={[s.small, { color: ink, backgroundColor: fill, paddingVertical: 5, paddingHorizontal: 9, borderRadius: 10 }]}>{label}</Text>
          </View>
          {staff && <Text style={[s.body, s.bold]}>{row.clientName}</Text>}
          <Text style={s.body}>{row.note}</Text>
          {row.status === 'pending' && (staff ? <View style={s.row}>
            <View style={{ flex: 1 }}><Button title="Confirmer" onPress={() => update(row, 'confirmed')} busy={busy === row.id} disabled={Boolean(busy)} /></View>
            <View style={{ flex: 1 }}><Button title="Refuser" secondary onPress={() => update(row, 'rejected')} disabled={Boolean(busy)} /></View>
          </View> : <Button title="Annuler ma demande" secondary onPress={() => update(row, 'cancelled')} busy={busy === row.id} disabled={Boolean(busy)} />)}
          {!staff && row.status === 'confirmed' && <Button title="Annuler le rendez-vous" secondary onPress={() => update(row, 'cancelled')} busy={busy === row.id} disabled={Boolean(busy)} />}
          {staff && row.status === 'confirmed' && <Button title="Préparer le dépôt" icon="plus" secondary onPress={() =>
            navigation.navigate('Nouveau dépôt', { appointment: { id: row.id, email: row.clientEmail, note: row.note, date: row.date } })} />}
          {!staff && row.orderId && <Button title="Suivre cette commande" icon="arrow-right" secondary onPress={() =>
            navigation.navigate('Détail et suivi', { id: row.orderId })} />}
        </View>;
      })}
    </View> : <Empty title="Aucune demande" text={staff ? 'Les demandes correspondant à ce filtre apparaîtront ici.' : 'Votre premier rendez-vous apparaîtra ici.'} icon="calendar-blank-outline" />)}
  </ResourcePage>;
}

export function PaymentInfo({ order }) {
  return <View style={{ gap: 4 }}>
    <Text style={[s.body, s.bold]}>{order.payment ? 'Réglée au comptoir' : 'À régler au comptoir'}</Text>
    {order.payment && <Text style={s.small}>{order.payment.method === 'cash' ? 'Espèces' : 'Carte bancaire'} · {stamp(order.payment.at)}</Text>}
  </View>;
}
