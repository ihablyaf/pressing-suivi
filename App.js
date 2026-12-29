import React from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthScreen, ClientOrdersScreen, DashboardScreen, DepositScreen, DetailScreen, StaffOrdersScreen } from './src/screens';
import { SessionProvider, useSession } from './src/store';
import { AppointmentsScreen, CatalogScreen, PublicHomeScreen } from './src/services';
import { EstimateScreen, GarmentScreen } from './src/catalogue';
import { NotificationsScreen, OperationsScreen } from './src/operations';
import { Icon, c } from './src/ui';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: c.bg, text: c.ink, primary: c.blue, border: c.border } };
const tabIcons = { Accueil: 'view-dashboard-outline', 'Nouveau dépôt': 'plus-box-outline', Commandes: 'clipboard-text-outline', Demandes: 'calendar-outline', Pilotage: 'chart-box-outline' };

function StaffTabs() {
  return <Tabs.Navigator screenOptions={({ route }) => ({
    headerShown: false,
    tabBarActiveTintColor: c.blue,
    tabBarInactiveTintColor: c.muted,
    tabBarStyle: { backgroundColor: c.paper, borderTopColor: c.border, ...(Platform.OS === 'web' ? { height: 62 } : {}) },
    tabBarLabelStyle: { fontSize: 11, lineHeight: 15, fontWeight: '700' },
    tabBarIcon: ({ color, size }) => <Icon name={tabIcons[route.name]} color={color} size={size} />,
  })}>
    <Tabs.Screen name="Accueil" component={DashboardScreen} />
    <Tabs.Screen name="Nouveau dépôt" component={DepositScreen} options={{ tabBarLabel: 'Dépôt' }} />
    <Tabs.Screen name="Commandes" component={StaffOrdersScreen} />
    <Tabs.Screen name="Demandes" component={AppointmentsScreen} />
    <Tabs.Screen name="Pilotage" component={OperationsScreen} />
  </Tabs.Navigator>;
}

function Routes() {
  const { session, booting } = useSession();
  if (booting) return <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center' }}><ActivityIndicator color={c.blue} /></View>;
  return <NavigationContainer theme={theme}>
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!session ? <>
        <Stack.Screen name="Accueil" component={PublicHomeScreen} />
        <Stack.Screen name="Connexion" component={AuthScreen} />
        <Stack.Screen name="Tarifs" component={CatalogScreen} navigationKey="public" />
        <Stack.Screen name="Vêtement 3D" component={GarmentScreen} navigationKey="public" />
        <Stack.Screen name="Estimation" component={EstimateScreen} navigationKey="public" />
      </> : session.user.role === 'staff'
        ? <Stack.Screen name="Espace commerçant" component={StaffTabs} />
        : <>
          <Stack.Screen name="Mes commandes" component={ClientOrdersScreen} />
          <Stack.Screen name="Détail et suivi" component={DetailScreen} />
          <Stack.Screen name="Mes rendez-vous" component={AppointmentsScreen} />
          <Stack.Screen name="Tarifs" component={CatalogScreen} navigationKey="client" />
          <Stack.Screen name="Vêtement 3D" component={GarmentScreen} navigationKey="client" />
          <Stack.Screen name="Estimation" component={EstimateScreen} navigationKey="client" />
          <Stack.Screen name="Notifications" component={NotificationsScreen} />
        </>}
    </Stack.Navigator>
  </NavigationContainer>;
}

export default function App() {
  return <SafeAreaProvider><SessionProvider><StatusBar style="dark" /><Routes /></SessionProvider></SafeAreaProvider>;
}
