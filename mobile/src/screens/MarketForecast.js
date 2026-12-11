import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { AppConstants } from '../constants';
import { AppTheme } from '../theme';

const colors = AppTheme.colors;
const money = value => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(value);
const identity = series => JSON.stringify(series);
const shortDate = date => date.slice(8) + '/' + date.slice(5, 7);

async function request(path, signal, body) {
  const response = await fetch(AppConstants.aiApiBaseUrl + path, {
    signal,
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Market request failed.');
  return data;
}

function Choice({ label, onPress, active = false }) {
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: active }}
      onPress={onPress} style={[styles.choice, active && styles.active]}>
      <Text style={[styles.choiceText, active && styles.activeText]}>{label}</Text>
    </TouchableOpacity>
  );
}

function PriceChart({ result }) {
  const [width, setWidth] = useState(0);
  const history = result.history.slice(-14);
  const points = [...history, ...result.forecast];
  const span = Math.max(1, Date.parse(points.at(-1).date) - Date.parse(points[0].date));
  const plotWidth = Math.max(1, width - 66);
  const height = 144;
  const values = points.flatMap(item => [item.price, item.low, item.high].filter(value => value != null));
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  const padding = Math.max(5, (maximum - minimum) * 0.12);
  const low = Math.max(0, minimum - padding);
  const high = maximum + padding;
  const x = date => 52 + plotWidth * (Date.parse(date) - Date.parse(points[0].date)) / span;
  const y = price => 8 + height * (high - price) / (high - low);
  const ticks = [0, 1, 2, 3];
  return (
    <View onLayout={event => setWidth(event.nativeEvent.layout.width)}
      accessible accessibilityLabel="Price chart in rupees per quintal. Values are listed below.">
      {width > 66 && <>
        <View style={{ height: height + 20 }}>
          {ticks.map(tick => {
            const value = high - tick * (high - low) / 3;
            return <View key={tick} style={[styles.grid, { top: y(value) }]}>
              <Text style={styles.axis}>{money(value)}</Text><View style={styles.gridLine} />
            </View>;
          })}
          {points.map((point, index) => {
            const predicted = index >= history.length;
            const color = predicted ? '#1D59A9' : colors.primary;
            const left = x(point.date);
            const top = y(point.price);
            const previous = points[index - 1];
            const dx = previous ? left - x(previous.date) : 0;
            const dy = previous ? top - y(previous.price) : 0;
            return <React.Fragment key={point.date}>
              {point.low != null && <View style={{
                position: 'absolute', left: left - 3, top: y(point.high),
                height: Math.max(1, y(point.low) - y(point.high)), width: 6, backgroundColor: '#C6DDFB',
              }} />}
              {previous && <View style={{
                position: 'absolute', left: left - dx / 2 - Math.hypot(dx, dy) / 2,
                top: top - dy / 2, width: Math.hypot(dx, dy), height: 2, backgroundColor: color,
                transform: [{ rotate: Math.atan2(dy, dx) + 'rad' }],
              }} />}
              <View style={{ position: 'absolute', left: left - 2, top: top - 2, width: 5, height: 5,
                borderRadius: 3, backgroundColor: color }} />
            </React.Fragment>;
          })}
        </View>
        <View style={styles.dates}>
          <Text style={styles.axis}>{shortDate(points[0].date)}</Text>
          <Text style={styles.axis}>{shortDate(points.at(-1).date)}</Text>
        </View>
      </>}
      <Text style={styles.help}>Green · Reported {result.forecast.length > 0 && '    Blue · Forecast'}</Text>
    </View>
  );
}

export function MarketForecast() {
  const [catalog, setCatalog] = useState(null);
  const [crop, setCrop] = useState('');
  const [district, setDistrict] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [details, setDetails] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [next, setNext] = useState(null);
  const [chosen, setChosen] = useState([]);
  const [results, setResults] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    request('/market-series', controller.signal).then(data => {
      if (active) setCatalog(data);
    }).catch(() => {
      if (active) setError(controller.signal.aborted ? 'Market request timed out.' :
        'Mandi prices are unavailable. Try again shortly.');
    }).finally(() => clearTimeout(timeout));
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [refresh]);

  useEffect(() => {
    if (!crop) return;
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    setLoading(true);
    setError('');
    const path = '/market-series?crop=' + encodeURIComponent(crop) + '&district=' + encodeURIComponent(district) +
      '&offset=' + page;
    request(path, controller.signal).then(data => {
      if (!active) return;
      setDistricts(data.districts);
      setDetails(data.details);
      setNext(data.next_offset);
    }).catch(() => {
      if (active) setError('Could not load these markets.');
    }).finally(() => {
      clearTimeout(timer);
      if (active) setLoading(false);
    });
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [crop, district, page, refresh]);

  useEffect(() => {
    if (!chosen.length) return;
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    setResults([]);
    Promise.all(chosen.map(series => request('/market-forecast', controller.signal, { series })))
      .then(data => { if (active) setResults(data); })
      .catch(() => { if (active) setError('Could not load the selected prices.'); })
      .finally(() => clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [chosen, refresh]);

  function pickCrop(value) {
    setCrop(value); setDistrict(''); setPage(0); setDetails([]); setDistricts([]);
    setChosen([]); setResults([]); setError('');
  }

  function pickMarket(series) {
    setError('');
    setResults([]);
    setChosen(prior => {
      const alreadySelected = prior.some(item => identity(item) === identity(series));
      return alreadySelected ? prior.filter(item => identity(item) !== identity(series)) : [...prior.slice(-1), series];
    });
  }

  const crops = catalog?.crops.filter(value => value.toLowerCase().includes(search.trim().toLowerCase())) || [];
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Mandi prices</Text>
      <Text style={styles.help}>Maharashtra wholesale prices · ₹ per quintal (100 kg)</Text>
      {!!error && <View accessibilityLiveRegion="polite"><Text style={styles.error}>{error}</Text>
        <Choice label="Retry" onPress={() => { setError(''); setRefresh(value => value + 1); }} /></View>}
      {!catalog && !error && <ActivityIndicator color={colors.primary} accessibilityLabel="Loading crops" />}
      {catalog && <>
        <TextInput accessibilityLabel="Search crops" placeholder="Search crops" value={search} onChangeText={setSearch} style={styles.input} />
        <ScrollView horizontal keyboardShouldPersistTaps="handled" contentContainerStyle={styles.choices}>
          {crops.map(value => <Choice key={value} label={value} active={crop === value} onPress={() => pickCrop(value)} />)}
        </ScrollView>
        {!crops.length && <Text style={styles.help}>No crop matches your search.</Text>}
      </>}
      {!!crop && <>
        <Text style={styles.section}>District</Text>
        <ScrollView horizontal contentContainerStyle={styles.choices}>
          {['', ...districts].map(value => <Choice key={value} label={value || 'All districts'} active={value === district}
            onPress={() => { setDistrict(value); setPage(0); }} />)}
        </ScrollView>
        <Text style={styles.section}>Compare markets</Text>
        <Text style={styles.help}>Select up to two listings. Match variety and grade when comparing prices.</Text>
        {loading ? <ActivityIndicator color={colors.primary} accessibilityLabel="Loading markets" /> :
          <ScrollView style={styles.marketList} nestedScrollEnabled>
            {details.map(item => <Choice key={identity(item.series)}
              label={item.series.slice(1).filter(Boolean).join(' · ') + ' · ' + shortDate(item.last_date)}
              active={chosen.some(value => identity(value) === identity(item.series))}
              onPress={() => pickMarket(item.series)} />)}
            {!details.length && <Text style={styles.help}>No reported prices for this selection.</Text>}
          </ScrollView>}
        <View style={styles.choices}>
          {page > 0 && <Choice label="Previous markets" onPress={() => setPage(page - 100)} />}
          {next != null && <Choice label="More markets" onPress={() => setPage(next)} />}
        </View>
      </>}
      {chosen.length > 0 && !results.length && !error &&
        <ActivityIndicator color={colors.primary} accessibilityLabel="Loading selected prices" />}
      {results.map(result => <View key={identity(result.series)} style={styles.result}>
        <Text style={styles.section}>{result.series.slice(1).filter(Boolean).join(' · ')}</Text>
        <Text style={styles.latest}>₹{money(result.history.at(-1).price)} / quintal</Text>
        <Text style={styles.help}>Last reported {result.last_date}</Text>
        <PriceChart result={result} />
        <Text style={styles.help}>Recent reported prices</Text>
        {result.history.slice(-3).map(point => <Text key={point.date}>
          {shortDate(point.date)}   ₹{money(point.price)}
        </Text>)}
        {result.message && <Text style={styles.notice}>{result.message}</Text>}
        {!!result.forecast.length && <>
          <Text style={styles.section}>Next seven days</Text>
          {result.forecast.map(point => <Text key={point.date}>
            {shortDate(point.date)}   ₹{money(point.price)}   {point.low == null ? 'Range unavailable' :
              '₹' + money(point.low) + '–₹' + money(point.high)}
          </Text>)}
          <Text style={styles.help}>Ranges reflect past forecast errors. Confirm current prices with the mandi.</Text>
          <Text style={styles.help}>{result.method} · Typical held-out error ₹{money(result.mae)} / quintal</Text>
        </>}
        <Choice label={result.source} onPress={() => Linking.openURL(result.source_url)} />
      </View>)}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, padding: 16, borderRadius: 18, gap: 12 },
  title: { color: colors.primaryDark, fontSize: 25, fontWeight: '800' },
  section: { color: colors.primaryDark, fontSize: 16, fontWeight: '700' },
  help: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  input: { borderWidth: 1, borderColor: colors.border, padding: 12, borderRadius: 12 },
  choices: { flexDirection: 'row', gap: 6 },
  choice: { marginVertical: 3, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 10, backgroundColor: colors.chipBg },
  active: { backgroundColor: colors.primaryDark },
  choiceText: { color: colors.primaryDark, fontWeight: '600' },
  activeText: { color: 'white' },
  marketList: { maxHeight: 212 },
  result: { borderTopWidth: 1, borderColor: colors.border, paddingTop: 12, gap: 7 },
  latest: { color: colors.primaryDark, fontSize: 22, fontWeight: '700' },
  notice: { backgroundColor: '#FFF3D9', color: '#6B4300', padding: 10, borderRadius: 8 },
  error: { color: '#A32020', fontWeight: '600' },
  grid: { position: 'absolute', left: 0, right: 10, flexDirection: 'row', alignItems: 'center' },
  axis: { color: colors.textMuted, fontSize: 11, minWidth: 51 },
  gridLine: { height: 1, flex: 1, backgroundColor: colors.border },
  dates: { flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 51 },
});
