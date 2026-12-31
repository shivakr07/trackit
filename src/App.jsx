import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Pressable, ScrollView, StyleSheet, View, useColorScheme } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Ionicons } from '@expo/vector-icons';
import paymentListener from '../modules/payment-listener';
import { dailyAllowance } from './plan.js';
import { ingest } from './queue.js';
import { loadData, saveData } from './storage';
import { ThemeContext, resolveTheme, useTheme } from './theme.js';
import { tracked } from './tracking.js';
import { IconButton, Txt, radius, styles as shared, Button } from './ui.jsx';
import Glow from './Glow.jsx';
import Sheets from './Sheets.jsx';
import Home from './screens/Home.jsx';
import Activity from './screens/Activity.jsx';
import Insights from './screens/Insights.jsx';
import Goals from './screens/Goals.jsx';
import GroupSpend from './screens/GroupSpend.jsx';
import About from './screens/About.jsx';
import Privacy from './screens/Privacy.jsx';
import Categories from './screens/Categories.jsx';
import Emis from './screens/Emis.jsx';
import Family from './screens/Family.jsx';
import { Explore, More, Settings, Subscriptions, Wants } from './screens/More.jsx';

const tabs = [['home', 'Home', 'home'], ['activity', 'Activity', 'receipt'], ['insights', 'Insights', 'bar-chart'], ['goals', 'Goals', 'flag'], ['more', 'More', 'grid']];
const screens = {
  home: ['Trackit', Home], activity: ['Activity', Activity], insights: ['Insights', Insights], goals: ['Goals', Goals], more: ['More', More],
  explore: ['Explore', Explore], emis: ['EMIs', Emis], family: ['For my family', Family],
  group: ['Group spend', GroupSpend], wants: ['Want list', Wants], subscriptions: ['Subscriptions', Subscriptions], categories: ['Categories', Categories], settings: ['Settings', Settings], about: ['About', About], privacy: ['Privacy policy', Privacy],
};

function Shell({ data: all, commit, capture, history, undo }) {
  const theme = useTheme();
  const data = tracked(all);
  const daily = dailyAllowance(data);
  const [screen, setScreen] = useState('home');
  const [date, setDate] = useState(new Date());
  const [sheet, setSheet] = useState(null);
  const [notice, setNotice] = useState(null);
  const notify = (text, canUndo = false) => setNotice({ text, undo: canUndo ? history.current : null });
  const scroll = useRef(null);
  const isTab = tabs.some(([key]) => key === screen);
  const go = next => { setScreen(next); setNotice(null); scroll.current?.scrollTo({ y: 0, animated: false }); };

  useEffect(() => {
    if (screen === 'home') return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { go(isTab ? 'home' : 'more'); return true; });
    return () => subscription.remove();
  }, [screen, isTab]);

  // Every capture check creates a new object, so this also asks again when the app is reopened.
  const reviewed = useRef(null);
  const greeted = useRef(0);
  useEffect(() => {
    if (sheet || !capture.checked) return;
    if (data.queue.length) {
      if (reviewed.current === capture) return;
      reviewed.current = capture;
      greeted.current = capture.visit;
      setSheet({ kind: 'review' });
    } else if (daily && greeted.current !== capture.visit) {
      greeted.current = capture.visit;
      setSheet({ kind: 'daily' });
    }
  }, [capture, sheet]);

  const inMonth = value => value.getMonth() === date.getMonth() && value.getFullYear() === date.getFullYear();
  const monthly = data.transactions.filter(item => inMonth(new Date(item.transaction_date))).sort((first, second) => second.transaction_date - first.transaction_date);
  const app = {
    data, all, daily, date, setDate, monthly, go, capture, notify,
    open: (kind, values = {}) => setSheet({ kind, ...values }),
    run: operation => { try { commit(operation); } catch (failure) { notify(failure.message); } },
  };
  const [title, Screen] = screens[screen];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }} edges={['top', 'bottom']}>
      {screen === 'home' && <Glow />}
      <View style={styles.frame}>
        <ScrollView ref={scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            {!isTab && <View style={{ marginLeft: -13 }}><IconButton icon="chevron-back" label="Back" onPress={() => go('more')} /></View>}
            <View style={shared.grow}>
              <Txt size="title" accessibilityRole="header">{title}</Txt>
              {screen === 'home' && data.settings.displayName !== '' && <Txt color={theme.muted}>Hello, {data.settings.displayName}</Txt>}
            </View>
            {['home', 'activity'].includes(screen) && <IconButton filled icon="add" label="Add transaction" onPress={() => setSheet({ kind: 'transaction' })} />}
          </View>
          <Screen app={app} />
        </ScrollView>
        {notice && (
          <View accessibilityLiveRegion="polite" style={[styles.notice, { backgroundColor: theme.accentSoft }]}>
            <Txt style={shared.grow}>{notice.text}</Txt>
            {notice.undo && notice.undo === history.current && <Button kind="plain" icon="arrow-undo-outline" style={{ paddingHorizontal: 8 }} onPress={() => { undo(); setNotice(null); }}>Undo</Button>}
            <IconButton icon="close" label="Dismiss" onPress={() => setNotice(null)} />
          </View>
        )}
        <View style={[styles.tabBar, { backgroundColor: theme.background, borderColor: theme.line }]} accessibilityRole="tablist">
          {tabs.map(([key, label, icon]) => {
            const selected = key === screen || (key === 'more' && !isTab);
            return (
              <Pressable key={key} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected }} onPress={() => go(key)} style={styles.tab}>
                <Ionicons name={selected ? icon : `${icon}-outline`} size={21} color={selected ? theme.ink : theme.muted} />
                <Txt size="small" color={selected ? theme.ink : theme.muted} style={{ fontSize: 11, lineHeight: 15, fontFamily: 'Inter_500Medium' }}>{label}</Txt>
              </Pressable>
            );
          })}
        </View>
      </View>
      <Sheets sheet={sheet} data={data} all={all} commit={commit} notify={notify} history={history} undo={undo} go={go} open={app.open} onClose={() => setSheet(null)} />
    </SafeAreaView>
  );
}

const newVisitAfter = 30 * 60 * 1000;

export default function App() {
  const deviceScheme = useColorScheme();
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold });
  const [data, setData] = useState(null);
  const [fatal, setFatal] = useState('');
  const [capture, setCapture] = useState({ supported: paymentListener !== null, enabled: false, error: '', checked: paymentListener === null, visit: 1 });
  const latest = useRef(null);
  const history = useRef(null);
  const store = next => {
    saveData(next);
    latest.current = next;
    setData(next);
  };
  const commit = operation => {
    const before = latest.current;
    store(operation(before));
    history.current = { before };
  };
  const undo = () => {
    if (!history.current) return;
    store(history.current.before);
    history.current = null;
  };
  useEffect(() => {
    try { latest.current = loadData(); setData(latest.current); } catch (failure) { setFatal(`Can't read your saved data: ${failure.message}`); return undefined; }
    if (!paymentListener) return undefined;
    let visit = 1;
    let leftAt = 0;
    const collect = async () => {
      try {
        const enabled = paymentListener.isEnabled() && paymentListener.hasConsent();
        const waiting = await paymentListener.getWaiting();
        if (waiting.length) {
          commit(current => ingest(current, waiting));
          // Undoing past this point would lose the new payments.
          history.current = null;
          await paymentListener.consume(waiting.map(item => item.id));
        }
        setCapture({ supported: true, enabled, error: '', checked: true, visit });
      } catch (failure) {
        setCapture(previous => ({ ...previous, error: `Couldn't load new payments: ${failure.message}`, checked: true, visit }));
      }
    };
    collect();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background') leftAt = Date.now();
      if (state !== 'active') return;
      if (leftAt && Date.now() - leftAt >= newVisitAfter) visit += 1;
      leftAt = 0;
      collect();
    });
    return () => subscription.remove();
  }, []);
  const theme = resolveTheme(data?.settings.theme, deviceScheme);
  return (
    <SafeAreaProvider>
      <ThemeContext.Provider value={theme}>
        <StatusBar style={theme.dark ? 'light' : 'dark'} />
        {data && (fontsLoaded || fontError) ? <Shell data={data} commit={commit} capture={capture} history={history} undo={undo} /> : (
          <View style={[styles.loading, { backgroundColor: theme.background }]}>
            {fatal ? <Txt color={theme.red}>{fatal}</Txt> : <ActivityIndicator size="large" color={theme.accent} />}
          </View>
        )}
      </ThemeContext.Provider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' },
  content: { paddingHorizontal: 20, paddingBottom: 32 },
  header: { minHeight: 88, paddingTop: 18, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  notice: { borderRadius: radius, paddingLeft: 16, paddingRight: 4, marginHorizontal: 20, marginBottom: 8, flexDirection: 'row', alignItems: 'center' },
  tabBar: { flexDirection: 'row', minHeight: 62, borderTopWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 3 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});
