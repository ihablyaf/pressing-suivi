import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { request } from './api';
import { useSession } from './store';
import { fullDate, localDate, money, priceInCents, stamp, statuses } from './format';
import { Badge, Brand, Button, Empty, Field, FilterBar, Heading, Hero, Icon, IconTile, Message, OrderCard, Page, c, s } from './ui';

export function AuthScreen() {
  const { signIn, notice } = useSession();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [demo, setDemo] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { request('/health').then(data => setDemo(data.demo)).catch(() => {}); }, []);

  async function submit(credentials = { name, email, password }, target = mode) {
    setError('');
    setBusy(true);
    try { await signIn(target, credentials); }
    catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <Page auth>
    <Brand />
    <Hero title="Du dépôt au retrait" text="Consultez l’état de vos vêtements et sachez quand passer au pressing." icon="tshirt-crew-outline" />
    <View style={[s.card, { gap: 14 }]}>
      <Heading title={mode === 'login' ? 'Connexion' : 'Créer un compte'} />
      {(error || notice) && <Message error>{error || notice}</Message>}
      {mode === 'register' && <Field label="Nom complet" value={name} autoComplete="name" onChangeText={setName} maxLength={80} />}
      <Field label="Adresse e-mail" icon="email-outline" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" maxLength={254} />
      <Field label="Mot de passe" icon="lock-outline" value={password} onChangeText={setPassword} autoCapitalize="none"
        autoComplete={mode === 'login' ? 'current-password' : 'new-password'} secureTextEntry={!visible} maxLength={128}
        onSubmitEditing={() => !busy && submit()} />
      <Pressable accessibilityRole="button" onPress={() => setVisible(!visible)} style={[s.row, { alignSelf: 'flex-start' }]}>
        <Icon name={visible ? 'eye-off-outline' : 'eye-outline'} color={c.blue} size={17} />
        <Text style={[s.small, { color: c.blue }]}>{visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}</Text>
      </Pressable>
      <Button title={mode === 'login' ? 'Se connecter' : 'Créer mon compte'} onPress={() => submit()} busy={busy} icon="arrow-right" />
      <Button title={mode === 'login' ? 'Créer un compte client' : 'Revenir à la connexion'} secondary disabled={busy} onPress={() => {
        setMode(mode === 'login' ? 'register' : 'login');
        setError('');
      }} />
    </View>
    {demo && <View style={{ gap: 9 }}>
      <Text style={s.section}>Comptes de démonstration</Text>
      <Text style={s.muted}>Ouvrez l’un des deux espaces pour essayer le suivi.</Text>
      <View style={s.row}>
        <View style={{ flex: 1 }}><Button title="Commerçant" icon="storefront-outline" secondary disabled={busy}
          onPress={() => submit({ email: 'camille@pressing.test', password: 'PressingDemo26!' }, 'login')} /></View>
        <View style={{ flex: 1 }}><Button title="Client" icon="account-outline" secondary disabled={busy}
          onPress={() => submit({ email: 'lina@pressing.test', password: 'PressingDemo26!' }, 'login')} /></View>
      </View>
    </View>}
  </Page>;
}

function useResource(path) {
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

function LoadState({ resource }) {
  return <>
    {resource.loading && !resource.data && <ActivityIndicator color={c.blue} accessibilityLabel="Chargement" />}
    {resource.error ? <><Message error>{resource.error}</Message><Button title="Réessayer" onPress={resource.reload} secondary /></> : null}
  </>;
}

function ResourcePage({ resource, children, detail = false, back }) {
  const { signOut } = useSession();
  return <Page tab={!detail} refreshing={resource.loading} refresh={resource.reload}>
    <Brand action={back || signOut} actionIcon={back ? 'arrow-left' : 'logout'} actionLabel={back ? 'Retour' : 'Se déconnecter'} />
    {children}
  </Page>;
}

export function DashboardScreen({ navigation }) {
  const { session } = useSession();
  const resource = useResource('/orders');
  const orders = resource.data ?? [];
  const active = orders.filter(order => order.status < 3);
  const today = active.filter(order => order.due === localDate());
  const stats = [
    ['En cours', active.length, 'progress-clock', c.blueLight, c.blue, 'active'],
    ['Prêtes', active.filter(order => order.status === 2).length, 'check-circle-outline', '#DEF6E8', '#16694F', '2'],
  ];

  return <ResourcePage resource={resource}>
    <Heading title={'Bonjour, ' + session.user.name.split(' ')[0]} subtitle={fullDate(localDate())} />
    <Hero title="Nouveau dépôt" text="Enregistrez les vêtements et donnez au client une date de retrait." icon="inbox-arrow-down-outline">
      <Button title="Créer un dépôt" onPress={() => navigation.navigate('Nouveau dépôt')} icon="plus" light />
    </Hero>
    <LoadState resource={resource} />
    {resource.data && <>
      <View style={s.row}>{stats.map(([label, value, icon, fill, color, filter]) =>
        <Pressable key={label} accessibilityRole="button" accessibilityLabel={label + ', ' + value} onPress={() => navigation.navigate('Commandes', { filter })}
          style={({ pressed }) => [s.card, { flex: 1, gap: 7, opacity: pressed ? 0.7 : 1 }]}>
          <IconTile name={icon} fill={fill} color={color} size={37} />
          <Text style={s.title}>{value}</Text>
          <Text style={s.muted}>{label}</Text>
        </Pressable>)}</View>
      <View style={{ gap: 9 }}>
        <View style={s.spread}>
          <Text style={s.section}>Retraits du jour</Text>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Commandes', { filter: 'today' })}>
            <Text style={[s.small, { color: c.blue }]}>Tout voir</Text>
          </Pressable>
        </View>
        {today.length ? today.slice(0, 4).map(order =>
          <OrderCard key={order.id} order={order} staff onPress={() => navigation.navigate('Commandes', { filter: 'today', query: order.reference })} />
        ) : <Empty title="Aucun retrait prévu" text="Les dépôts attendus aujourd’hui apparaîtront ici." icon="calendar-blank-outline" />}
      </View>
    </>}
  </ResourcePage>;
}

const blankDraft = () => ({
  email: '', items: '', price: '', due: localDate(),
  requestId: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + '-' + Math.random().toString(36).slice(2),
});

export function DepositScreen({ navigation }) {
  const { session, call, signOut } = useSession();
  const key = 'pressing.draft.' + session.user.id;
  const [draft, setDraft] = useState(null);
  const draftRef = useRef(null);
  const queue = useRef(Promise.resolve());
  const [error, setError] = useState('');
  const [storageError, setStorageError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(null);
  useEffect(() => {
    let current = true;
    AsyncStorage.getItem(key).then(value => {
      const next = value ? { ...blankDraft(), ...JSON.parse(value) } : blankDraft();
      if (current) { draftRef.current = next; setDraft(next); }
    }).catch(() => {
      if (current) {
        const next = blankDraft();
        draftRef.current = next;
        setDraft(next);
        setStorageError('Le brouillon local n’a pas pu être chargé.');
      }
    });
    return () => { current = false; };
  }, [key]);

  function change(field, value) {
    const next = { ...draftRef.current, [field]: value };
    draftRef.current = next;
    setDraft(next);
    setSaved(null);
    setError('');
    queue.current = queue.current.then(() => AsyncStorage.setItem(key, JSON.stringify(next))).catch(() => {
      setStorageError('Le brouillon n’a pas pu être enregistré sur cet appareil.');
    });
  }

  async function submit() {
    const { email, items, price, due, requestId } = draft;
    const cents = priceInCents(price);
    if (!email.trim() || !items.trim() || !Number.isInteger(cents) || cents < 1 || !/^\d{4}-\d{2}-\d{2}$/.test(due)) {
      setError('Renseignez l’e-mail, les vêtements, le prix et la date au format AAAA-MM-JJ.');
      return;
    }
    setError('');
    setSaved(null);
    setBusy(true);
    try {
      await queue.current;
      const order = await call('/orders', { method: 'POST', body: { email, items, cents, due, requestId } });
      const next = blankDraft();
      draftRef.current = next;
      setDraft(next);
      setSaved(order);
      await AsyncStorage.removeItem(key).catch(() => setStorageError('Le dépôt est enregistré. Le brouillon local n’a pas pu être effacé.'));
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  return <Page tab>
    <Brand action={signOut} />
    <Heading title="Nouveau dépôt" subtitle="Associez les vêtements à un compte client." />
    {storageError ? <Message error>{storageError}</Message> : null}
    {saved && <View style={[s.card, { gap: 10 }]}>
      <Text accessibilityLiveRegion="polite" style={s.section}>Dépôt {saved.reference} enregistré</Text>
      <Button title="Voir cette commande" icon="arrow-right" secondary onPress={() => navigation.navigate('Commandes', { filter: 'all', query: saved.reference })} />
    </View>}
    {!draft ? <ActivityIndicator color={c.blue} /> : <View style={[s.card, { gap: 15 }]}>
      {error ? <Message error>{error}</Message> : null}
      <Field label="E-mail du client" placeholder="client@exemple.fr" keyboardType="email-address" autoCapitalize="none" icon="account-outline"
        value={draft.email} onChangeText={value => change('email', value)} maxLength={254} editable={!busy} />
      <Field label="Vêtements déposés" placeholder="Ex. 2 chemises et un manteau" multiline value={draft.items}
        onChangeText={value => change('items', value)} maxLength={300} editable={!busy} />
      <Field label="Prix total (€)" placeholder="18,00" keyboardType="decimal-pad" value={draft.price}
        onChangeText={value => change('price', value)} maxLength={8} editable={!busy} />
      <Field label="Retrait prévu (AAAA-MM-JJ)" value={draft.due} icon="calendar-outline"
        onChangeText={value => change('due', value)} maxLength={10} editable={!busy} />
      <Text style={s.small}>Le brouillon est enregistré sur cet appareil.</Text>
      <Button title="Enregistrer le dépôt" icon="check" busy={busy} onPress={submit} />
    </View>}
  </Page>;
}

const filters = [['all', 'Toutes'], ['active', 'En cours'], ['today', 'Aujourd’hui'], ...statuses.map((stage, index) => [String(index), stage.label])];
const nextAction = ['Démarrer le traitement', 'Marquer comme prête', 'Confirmer le retrait'];
export function StaffOrdersScreen({ route, navigation }) {
  const { call } = useSession();
  const resource = useResource('/orders');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (route.params?.filter !== undefined) {
      setFilter(route.params.filter);
      setQuery(route.params.query || '');
      navigation.setParams({ filter: undefined, query: undefined });
    }
  }, [route.params?.filter, route.params?.query, navigation]);

  const orders = (resource.data || []).filter(order => {
    const matches = filter === 'all' || (filter === 'active' && order.status < 3)
      || (filter === 'today' && order.due === localDate() && order.status < 3) || filter === String(order.status);
    const text = [order.clientName, order.clientEmail, order.reference, order.items].join(' ').toLowerCase();
    return matches && text.includes(query.trim().toLowerCase());
  });

  async function advance(order) {
    setBusy(order.id);
    setMessage('');
    setError('');
    try {
      const updated = await call('/orders/' + order.id + '/status', { method: 'PATCH', body: { status: order.status + 1 } });
      resource.setData(current => current.map(item => item.id === updated.id ? updated : item));
      setMessage(updated.reference + ' est maintenant « ' + statuses[updated.status].label + ' ».');
    } catch (failure) { setError(failure.message); }
    finally { setBusy(''); }
  }

  return <ResourcePage resource={resource}>
    <Heading title="Commandes" subtitle="Recherchez un dépôt ou mettez son statut à jour." />
    <Field placeholder="Nom, e-mail ou référence" icon="magnify" value={query} onChangeText={setQuery} />
    <FilterBar choices={filters} value={filter} onChange={setFilter} />
    <LoadState resource={resource} />
    {error ? <Message error>{error}</Message> : null}
    {message ? <Message>{message}</Message> : null}
    {resource.data && (orders.length ? <View style={{ gap: 10 }}>
      {orders.map(order => <OrderCard key={order.id} order={order} staff>
        {order.status < 3 && <Button title={nextAction[order.status]} onPress={() => advance(order)}
          secondary icon="arrow-right" busy={busy === order.id} disabled={Boolean(busy)} />}
      </OrderCard>)}
    </View> : <Empty title="Aucune commande" text="Modifiez les filtres ou créez un nouveau dépôt." icon="magnify" />)}
  </ResourcePage>;
}

export function ClientOrdersScreen({ navigation }) {
  const { session } = useSession();
  const resource = useResource('/orders');
  const [filter, setFilter] = useState('all');
  const orders = resource.data || [];
  const ready = orders.filter(order => order.status === 2);
  const visible = filter === 'all' ? orders : orders.filter(order => filter === 'active' ? order.status < 3 : order.status === 3);
  return <ResourcePage resource={resource} detail>
    <Heading title="Mes commandes" subtitle={'Bonjour, ' + session.user.name.split(' ')[0] + '. Retrouvez vos dépôts ici.'} />
    {ready.length > 0 && <Hero title={ready.length === 1 ? 'Une commande prête' : ready.length + ' commandes prêtes'}
      text="Vos vêtements sont disponibles au pressing." icon="check-circle-outline">
      <Button title={ready[0].reference} light icon="arrow-right" onPress={() => navigation.navigate('Détail et suivi', { id: ready[0].id })} />
    </Hero>}
    <View style={{ gap: 10 }}>
      <View style={s.spread}>
        <FilterBar choices={[['all', 'Toutes'], ['active', 'En cours'], ['past', 'Retirées']]} value={filter} onChange={setFilter} />
        <Pressable accessibilityRole="button" accessibilityLabel="Actualiser les commandes" hitSlop={7} onPress={resource.reload}><Icon name="refresh" color={c.blue} /></Pressable>
      </View>
      <LoadState resource={resource} />
      {resource.data && (visible.length ? visible.map(order =>
        <OrderCard key={order.id} order={order} onPress={() => navigation.navigate('Détail et suivi', { id: order.id })} />
      ) : <Empty title="Aucune commande" text={filter === 'all' ? 'Votre prochain dépôt apparaîtra ici.' : 'Aucune commande dans ce filtre.'} />)}
    </View>
  </ResourcePage>;
}

export function DetailScreen({ route, navigation }) {
  const resource = useResource('/orders/' + route.params.id);
  const order = resource.data;
  return <ResourcePage resource={resource} detail back={() => navigation.goBack()}>
    <Heading title="Suivi du dépôt" subtitle={order?.reference} />
    <LoadState resource={resource} />
    {order && <>
      <View style={[s.card, { gap: 12 }]}>
        <View style={s.spread}><IconTile name="hanger" /><Badge status={order.status} /></View>
        <Text style={s.section}>{order.items}</Text>
        <View style={s.spread}><Text style={s.muted}>Prix total</Text><Text style={[s.body, s.bold]}>{money(order.cents)}</Text></View>
        <View style={s.spread}><Text style={s.muted}>Retrait prévu</Text><Text style={[s.body, s.bold, { flexShrink: 1, textAlign: 'right' }]}>{fullDate(order.due)}</Text></View>
      </View>
      <View style={[s.card, { gap: 14 }]}>
        <Text style={s.section}>Avancement</Text>
        {statuses.map((stage, index) => {
          const passed = order.history.find(step => step.status === index);
          return <View key={stage.label} style={s.row}>
            <IconTile name={passed ? stage.icon : 'circle-outline'} color={passed ? stage.ink : c.muted} fill={passed ? stage.fill : c.bg} size={36} />
            <View style={{ flex: 1 }}>
              <Text style={[s.body, s.bold]}>{stage.label}</Text>
              {passed && <Text style={s.small}>{stamp(passed.at)}</Text>}
            </View>
            {index === order.status && <Text style={[s.small, { color: c.blue }]}>Statut actuel</Text>}
          </View>;
        })}
      </View>
      <Button title="Actualiser le suivi" icon="refresh" secondary onPress={resource.reload} busy={resource.loading} />
    </>}
  </ResourcePage>;
}
