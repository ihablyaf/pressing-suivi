import React from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { money, shortDate, statuses } from './format';

export const c = {
  bg: '#F5F6FA', paper: '#FFFFFF', ink: '#192242', muted: '#555F79',
  border: '#E1E5EF', navy: '#172449', blue: '#304CC0', blueLight: '#E9EDFF',
  mint: '#BDF2DA', red: '#8C293C', redFill: '#FDECF0',
};
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { color: c.ink, fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -1.1 },
  section: { color: c.ink, fontSize: 19, lineHeight: 25, fontWeight: '800', letterSpacing: -0.35 },
  body: { color: c.ink, fontSize: 15, lineHeight: 21 },
  muted: { color: c.muted, fontSize: 14, lineHeight: 20 },
  small: { color: c.muted, fontSize: 12, lineHeight: 17, fontWeight: '600' },
  bold: { fontWeight: '750' },
  card: { backgroundColor: c.paper, borderRadius: 19, borderColor: c.border, borderWidth: 1, padding: 16 },
  input: { backgroundColor: c.paper, color: c.ink, borderRadius: 12, borderWidth: 1, borderColor: c.border, paddingHorizontal: 13, paddingVertical: 12, minHeight: 48, fontSize: 16 },
});

export const Icon = ({ name, size = 22, color = c.ink }) => <MaterialCommunityIcons
  name={name} size={size} color={color} aria-hidden accessibilityElementsHidden importantForAccessibility="no" />;

export function IconTile({ name, fill = c.blueLight, color = c.blue, size = 42 }) {
  return <View style={{ width: size, height: size, borderRadius: 12, backgroundColor: fill, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
    <Icon name={name} color={color} size={size * 0.55} />
  </View>;
}

export function Brand({ action, actionIcon = 'logout', actionLabel = 'Se déconnecter' }) {
  const navigation = useNavigation();
  function goHome() {
    const state = navigation.getState();
    const home = state.routeNames.includes('Accueil') ? 'Accueil' : 'Mes commandes';
    if (state.type === 'stack') {
      if (state.routes[state.index]?.name !== home) navigation.popTo(home);
    } else {
      navigation.navigate(home);
    }
  }
  return <View style={s.spread}>
    <Pressable accessibilityRole="button" accessibilityLabel="Pressing Suivi, retour à l’accueil" onPress={goHome}
      style={({ pressed }) => [s.row, { minHeight: 44, opacity: pressed ? 0.6 : 1 }]}>
      <IconTile name="hanger" fill={c.navy} color={c.mint} size={39} />
      <Text style={{ fontSize: 18, fontWeight: '800', color: c.ink, letterSpacing: -0.55 }}>Pressing Suivi</Text>
    </Pressable>
    {action && <Pressable accessibilityRole="button" accessibilityLabel={actionLabel} hitSlop={6} onPress={action}
      style={({ pressed }) => [s.card, { padding: 10, borderRadius: 12, opacity: pressed ? 0.55 : 1 }]}>
      <Icon name={actionIcon} color={c.muted} />
    </Pressable>}
  </View>;
}

export function Page({ children, refresh, refreshing = false, auth = false, tab = false }) {
  return <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={tab ? ['top', 'left', 'right'] : ['top', 'bottom', 'left', 'right']}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, alignItems: 'center' }}
        refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.blue} /> : undefined}>
        <View style={{ width: '100%', maxWidth: auth ? 530 : 800, padding: 20, paddingBottom: 30, gap: 20 }}>
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function Heading({ title, subtitle }) {
  return <View style={{ gap: 4 }}>
    <Text accessibilityRole="header" style={s.title}>{title}</Text>
    {subtitle && <Text style={s.muted}>{subtitle}</Text>}
  </View>;
}

export function Button({ title, onPress, icon, secondary = false, busy = false, disabled = false, light = false }) {
  const ink = secondary ? c.blue : light ? c.navy : c.paper;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || busy, busy }} disabled={disabled || busy} onPress={onPress}
    style={({ pressed }) => [s.row, {
      backgroundColor: secondary ? c.blueLight : light ? c.mint : c.blue, justifyContent: 'center',
      borderRadius: 13, minHeight: 47, paddingVertical: 9, paddingHorizontal: 13,
      opacity: pressed || disabled ? 0.65 : 1,
    }]}>
    {busy ? <ActivityIndicator size="small" color={ink} /> : icon && <Icon name={icon} size={19} color={ink} />}
    <Text style={{ color: ink, fontSize: 14, lineHeight: 19, fontWeight: '750', textAlign: 'center', flexShrink: 1 }}>{title}</Text>
  </Pressable>;
}

export function Field({ label, icon, style, ...props }) {
  return <View style={{ gap: 6 }}>
    {label && <Text style={[s.body, s.bold]}>{label}</Text>}
    <View style={{ justifyContent: 'center' }}>
      {icon && <View pointerEvents="none" style={{ position: 'absolute', left: 13, zIndex: 1 }}><Icon name={icon} size={19} color={c.muted} /></View>}
      <TextInput accessibilityLabel={label || props.placeholder} placeholderTextColor={c.muted}
        style={[s.input, icon && { paddingLeft: 40 }, style]} {...props} />
    </View>
  </View>;
}

export function Message({ children, error = false }) {
  return <View style={{ backgroundColor: error ? c.redFill : c.blueLight, padding: 12, borderRadius: 12, flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
    <Icon name={error ? 'alert-circle-outline' : 'information-outline'} color={error ? c.red : c.blue} size={18} />
    <Text accessibilityLiveRegion={error ? 'assertive' : 'polite'} style={[s.muted, { color: error ? c.red : c.navy, flex: 1 }]}>{children}</Text>
  </View>;
}

export function Empty({ title, text, icon = 'inbox-outline' }) {
  return <View style={[s.card, { alignItems: 'center', gap: 8, padding: 24 }]}>
    <IconTile name={icon} />
    <Text style={s.section}>{title}</Text>
    <Text style={[s.muted, { textAlign: 'center' }]}>{text}</Text>
  </View>;
}

export function Badge({ status }) {
  const stage = statuses[status];
  return <View style={[s.row, { gap: 5, alignSelf: 'flex-start', backgroundColor: stage.fill, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 20 }]}>
    <Icon name={stage.icon} size={13} color={stage.ink} />
    <Text style={{ color: stage.ink, fontSize: 12, fontWeight: '700' }}>{stage.label}</Text>
  </View>;
}

export function Hero({ title, text, icon, children }) {
  return <View style={{ backgroundColor: c.navy, borderRadius: 23, padding: 20, gap: 12, overflow: 'hidden' }}>
    <View pointerEvents="none" style={{ position: 'absolute', right: -37, top: -46, width: 196, height: 196, borderRadius: 98, borderWidth: 1, borderColor: '#465883', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 140, height: 140, borderRadius: 70, borderWidth: 1, borderColor: '#465883' }} />
    </View>
    <IconTile name={icon} fill="#27365F" color={c.mint} />
    <Text style={{ color: c.paper, fontSize: 26, lineHeight: 32, fontWeight: '800', letterSpacing: -0.6 }}>{title}</Text>
    <Text style={{ color: '#E1E8FF', fontSize: 14, lineHeight: 20 }}>{text}</Text>
    {children && <View style={{ alignSelf: 'flex-start', marginTop: 2 }}>{children}</View>}
  </View>;
}

export function OrderCard({ order, staff, onPress, children }) {
  const content = <>
    <View style={[s.spread, { alignItems: 'flex-start' }]}>
      <View style={[s.row, { flex: 1 }]}>
        <IconTile name="hanger" size={38} />
        <View style={{ flex: 1 }}>
          <Text style={[s.body, s.bold]}>{staff ? order.clientName : order.items}</Text>
          <Text style={s.small}>{order.reference}{staff ? ' · ' + order.items : ''}</Text>
        </View>
      </View>
      {onPress && <Icon name="chevron-right" color={c.muted} size={21} />}
    </View>
    <View style={[s.spread, { flexWrap: 'wrap' }]}>
      <Badge status={order.status} />
      <Text style={s.small}>{shortDate(order.due)} · <Text style={{ color: c.ink }}>{money(order.cents)}</Text></Text>
    </View>
    {children}
  </>;
  const style = [s.card, { gap: 13 }];
  return onPress ? <Pressable style={({ pressed }) => [...style, pressed && { opacity: 0.7 }]} accessibilityRole="button" onPress={onPress}>{content}</Pressable>
    : <View style={style}>{content}</View>;
}

export function FilterBar({ choices, value, onChange, disabled = false }) {
  return <View style={[s.row, { flexWrap: 'wrap', gap: 7 }]}>
    {choices.map(([key, label]) => <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: key === value, disabled }} disabled={disabled} onPress={() => onChange(key)}
      style={{ backgroundColor: key === value ? c.navy : c.paper, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: key === value ? c.navy : c.border }}>
      <Text style={[s.small, { color: key === value ? c.paper : c.muted }]}>{label}</Text>
    </Pressable>)}
  </View>;
}
