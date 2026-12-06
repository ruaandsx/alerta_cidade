import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, StyleSheet, Text } from 'react-native';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';

import { estaLogado, getUsuarioLogado } from './src/services/auth';
import { ocorrenciaDoPush } from './src/services/notificacoes';

// ── Telas de autenticação ──────────────────────────────────────────────────────
import WelcomeScreen              from './src/screens/WelcomeScreen';
import LoginScreen                from './src/screens/LoginScreen';
import RegisterScreen             from './src/screens/RegisterScreen';
import CompleteRegisterScreen     from './src/screens/CompleteRegisterScreen';
import ForgotPasswordPhoneScreen from './src/screens/ForgotPasswordScreen';
import NovaSenhaScreen from './src/screens/NovaSenhaScreen';
import VerificarEmailScreen from './src/screens/VerificarEmailScreen';
import RegisterSuccessScreen      from './src/screens/RegisterSuccessScreen';
import LoginSuccessScreen         from './src/screens/LoginSuccessScreen';

// ── Telas do usuário comum ─────────────────────────────────────────────────────
import HomeScreen                 from './src/screens/HomeScreen';
import NewReportScreen            from './src/screens/NewReportScreen';
import ReportSuccessScreen        from './src/screens/ReportSuccessScreen';
import ProfileScreen              from './src/screens/ProfileScreen';
import MyDataScreen               from './src/screens/MyDataScreen';
import HistoricoScreen            from './src/screens/HistoricoScreen';
import NotificationScreen from './src/screens/NotificationScreen';
import HelpSupportScreen from './src/screens/HelpSupportScreen';
import AboutScreen from './src/screens/AboutScreen';
import ReportDetailScreen from './src/screens/ReportDetailScreen';
import AssistenteScreen from './src/screens/AssistenteScreen';


// ── Telas do administrador ─────────────────────────────────────────────────────
import AdminHomeScreen            from './src/screens/AdminHomeScreen';
import AdminProfileScreen         from './src/screens/AdminProfileScreen';
import AdminUsersScreen           from './src/screens/AdminUsersScreen';
import AdminReportDetailScreen    from './src/screens/AdminReportDetailScreen';
import { AddUserStep1, AddUserStep2, AddUserStep3 } from './src/screens/AddUserScreen';

const Stack = createNativeStackNavigator();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

const linking = {
  prefixes: [Linking.createURL('/'), 'observacidade://'],
  config: {
    screens: {
      NovaSenha: 'nova-senha',
      VerificarEmail: 'verificar-email',
    },
  },
};

export type RootStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Cadastro: undefined;
  CompleteRegister: undefined;
  EsqueciSenha: undefined;
  NovaSenha: { token?: string } | undefined;
  VerificarEmail: { token?: string } | undefined;
  CadastroSucess: { email?: string } | undefined;
  LoginSucess: undefined;
  Home: undefined;
  NewReport: { ocorrencia?: any } | undefined;
  ReportSuccess: { ocorrencia?: any } | undefined;
  ReportDetail: { item: any };
  Profile: undefined;
  MeusDados: undefined;
  Historico: undefined;
  Notification: undefined;
  Ajuda: undefined;
  SobreObservaCidade: undefined;
  AdminHome: undefined;
  AdminProfile: undefined;
  AdminUsers: undefined;
  AdminReportDetail: { item: any };
  Assistente: undefined;
  AddUserStep1: undefined;
  AddUserStep2: { dados?: any } | undefined;
  AddUserStep3: { dados?: any; tipo?: 'USER' | 'ADMIN' } | undefined;
};

export default function App() {
  const [rotaInicial, setRotaInicial] = useState<string | null>(null);
  const [ocorrenciaPendente, setOcorrenciaPendente] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      try {
        if (await estaLogado()) {
          const usuario = await getUsuarioLogado();
          if (usuario?.precisaTrocarSenha) {
            setRotaInicial('MeusDados');
          } else {
            setRotaInicial(usuario?.role === 'ADMIN' ? 'AdminHome' : 'Home');
          }
        } else {
          setRotaInicial('Welcome');
        }
      } catch {
        setRotaInicial('Welcome');
      }
    })();
  }, []);

  // Toque na notificação: abre a solicitação. No início frio, a resposta fica
  // pendente até a navegação montar.
  useEffect(() => {
    function receber(resposta: Notifications.NotificationResponse | null) {
      const id = ocorrenciaDoPush(resposta);
      if (id) setOcorrenciaPendente(id);
    }

    Notifications.getLastNotificationResponseAsync().then(receber).catch(() => {});
    const inscricao = Notifications.addNotificationResponseReceivedListener(receber);

    return () => inscricao.remove();
  }, []);

  useEffect(() => {
    if (ocorrenciaPendente == null) return;
    if (!rotaInicial || rotaInicial === 'Welcome' || rotaInicial === 'Login') return;
    if (!navigationRef.isReady()) return;

    navigationRef.navigate('ReportDetail', { item: { id: ocorrenciaPendente } });
    setOcorrenciaPendente(null);
  }, [rotaInicial, ocorrenciaPendente]);

  if (!rotaInicial) {
    return (
      <View style={styles.boot}>
        <Text style={styles.bootMarca}>Observa Cidade</Text>
        <ActivityIndicator color="#1d4ed8" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer ref={navigationRef} linking={linking}>
        <Stack.Navigator
          initialRouteName={rotaInicial}
          screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
        >

          {/* ── AUTENTICAÇÃO ── */}
          <Stack.Screen name="Welcome"        component={WelcomeScreen} />
          <Stack.Screen name="Login"          component={LoginScreen} />
          <Stack.Screen name="Cadastro"       component={RegisterScreen} />
          <Stack.Screen name="CompleteRegister" component={CompleteRegisterScreen} />
          <Stack.Screen name="EsqueciSenha"   component={ForgotPasswordPhoneScreen} />
          <Stack.Screen name="NovaSenha"      component={NovaSenhaScreen} />
          <Stack.Screen name="VerificarEmail" component={VerificarEmailScreen} />
          <Stack.Screen name="CadastroSucess" component={RegisterSuccessScreen} />
          <Stack.Screen name="LoginSucess"    component={LoginSuccessScreen} />

          {/* ── USUÁRIO COMUM ── */}
          <Stack.Screen name="Home"           component={HomeScreen} />
          <Stack.Screen name="NewReport"      component={NewReportScreen} />
          <Stack.Screen name="ReportSuccess"  component={ReportSuccessScreen} />
          <Stack.Screen name="ReportDetail"   component={ReportDetailScreen} />
          <Stack.Screen name="Profile"        component={ProfileScreen} />
          <Stack.Screen name="MeusDados"      component={MyDataScreen} />
          <Stack.Screen name="Historico"      component={HistoricoScreen} />
          <Stack.Screen name="Notification"   component={NotificationScreen} />
          <Stack.Screen name="Ajuda"          component={HelpSupportScreen} />
          <Stack.Screen name="SobreObservaCidade" component={AboutScreen} />
          <Stack.Screen name="Assistente"     component={AssistenteScreen} />

          {/* ── ADMINISTRADOR ── */}
          <Stack.Screen name="AdminHome"      component={AdminHomeScreen} />
          <Stack.Screen name="AdminProfile"   component={AdminProfileScreen} />
          <Stack.Screen name="AdminUsers"     component={AdminUsersScreen} />
          <Stack.Screen name="AdminReportDetail" component={AdminReportDetailScreen} />
          <Stack.Screen name="AddUserStep1"   component={AddUserStep1} />
          <Stack.Screen name="AddUserStep2"   component={AddUserStep2} />
          <Stack.Screen name="AddUserStep3"   component={AddUserStep3} />

        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    backgroundColor: '#f5f7fb',
  },
  bootMarca: { fontSize: 20, fontWeight: '800', color: '#1d4ed8' },
});
