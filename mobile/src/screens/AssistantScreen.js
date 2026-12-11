import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Linking, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { AppConstants } from '../constants';
import { AppTheme } from '../theme';

const languages = {
  en: { label: 'English', locale: 'en-IN' },
  hi: { label: 'हिंदी', locale: 'hi-IN' },
  mr: { label: 'मराठी', locale: 'mr-IN' },
};

async function send(path, body, signal) {
  const response = await fetch(AppConstants.aiApiBaseUrl + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal,
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(typeof payload.detail === 'string' ? payload.detail : 'The service is unavailable.');
  }
  return response;
}

function spokenText(text) {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`#~]/g, '')
    .replace(/^\s*[-+]\s+/gm, '').replace(/\s+/g, ' ').trim();
}

function stopPlayback(playback) {
  if (!playback) return;
  playback.controller.abort();
  playback.finish?.();
  playback.audio?.pause();
  if (playback.url) URL.revokeObjectURL(playback.url);
  if (Platform.OS === 'web') window.speechSynthesis?.cancel();
}

function Action({ label, onPress, disabled }) {
  return (
    <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={[styles.button, disabled && styles.disabled]}>
      <Text style={styles.buttonText}>{label}</Text>
    </TouchableOpacity>
  );
}

export function AssistantScreen() {
  const [language, setLanguage] = useState('en');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [speechStatus, setSpeechStatus] = useState('');
  const playbackRef = useRef(null);
  const requestRef = useRef(null);
  const recognitionRef = useRef(null);
  const cache = useRef(new Map());

  useEffect(() => () => {
    const activeRequest = requestRef.current;
    requestRef.current = null;
    activeRequest?.abort();
    const playing = playbackRef.current;
    playbackRef.current = null;
    stopPlayback(playing);
    if (recognitionRef.current) {
      recognitionRef.current.onresult = null;
      recognitionRef.current.onerror = null;
      recognitionRef.current.abort();
    }
  }, []);

  function stopSpeaking() {
    const playing = playbackRef.current;
    playbackRef.current = null;
    stopPlayback(playing);
    setSpeechStatus('');
  }

  async function ask() {
    stopSpeaking();
    setAnswer(null);
    setError('');
    setBusy(true);
    const controller = new AbortController();
    requestRef.current = controller;
    const timer = setTimeout(() => controller.abort(), 28000);
    try {
      const response = await send('/assistant', { question: question.trim(), language }, controller.signal);
      const payload = await response.json();
      if (requestRef.current === controller) setAnswer(payload);
    } catch (error) {
      if (requestRef.current === controller) {
        setError(controller.signal.aborted ? 'The assistant timed out. Try asking again.' : error.message);
      }
    } finally {
      clearTimeout(timer);
      if (requestRef.current === controller) {
        requestRef.current = null;
        setBusy(false);
      }
    }
  }

  function listen() {
    const Recognition = Platform.OS === 'web' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!Recognition) {
      setError('Dictation requires Chrome or Edge with microphone permission.');
      return;
    }
    try {
      recognitionRef.current?.abort();
      const recognition = new Recognition();
      recognitionRef.current = recognition;
      recognition.lang = languages[language].locale;
      recognition.onresult = event => setQuestion(event.results[0][0].transcript);
      recognition.onerror = event => {
        if (event.error !== 'aborted') setError('Microphone: ' + event.error);
      };
      recognition.onend = () => {
        if (recognitionRef.current === recognition) recognitionRef.current = null;
      };
      setError('');
      recognition.start();
    } catch (error) {
      setError(error.message);
    }
  }

  async function speak() {
    if (Platform.OS !== 'web') {
      setError('Voice playback is available in the web app.');
      return;
    }
    stopSpeaking();
    setError('');
    const text = spokenText(answer.answer);
    if (!text) return;

    const target = answer.language;
    const voice = window.speechSynthesis?.getVoices().find(item => item.lang.toLowerCase().split('-')[0] === target);
    const playback = { controller: new AbortController() };
    playbackRef.current = playback;
    if (voice && target !== 'mr') {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.onend = () => { if (playbackRef.current === playback) stopSpeaking(); };
      utterance.onerror = () => {
        if (playbackRef.current === playback) {
          stopSpeaking();
          setError('Browser voice playback failed.');
        }
      };
      setSpeechStatus('Playing audio');
      window.speechSynthesis.speak(utterance);
      return;
    }

    const sentences = text.match(/[^.!?।]+[.!?।]*|[.!?।]+/g) || [text];
    async function load(sentence) {
      const key = target + ':' + sentence;
      if (cache.current.has(key)) return cache.current.get(key);
      const response = await send('/speech', { text: sentence.trim(), language: target }, playback.controller.signal);
      const blob = await response.blob();
      if (cache.current.size >= 40) cache.current.delete(cache.current.keys().next().value);
      cache.current.set(key, blob);
      return blob;
    }
    const prepare = sentence => load(sentence).then(audio => ({ audio }), error => ({ error }));
    try {
      setSpeechStatus('Preparing audio…');
      let pending = prepare(sentences[0]);
      for (let index = 0; index < sentences.length; index++) {
        const segment = await pending;
        if (playbackRef.current !== playback) return;
        if (segment.error) throw segment.error;
        pending = index + 1 < sentences.length ? prepare(sentences[index + 1]) : null;
        playback.url = URL.createObjectURL(segment.audio);
        playback.audio = new Audio(playback.url);
        setSpeechStatus('Playing sentence ' + (index + 1) + ' of ' + sentences.length);
        await new Promise((resolve, reject) => {
          playback.finish = resolve;
          playback.audio.onended = resolve;
          playback.audio.onerror = () => reject(new Error('Audio playback failed.'));
          playback.audio.play().catch(reject);
        });
        if (playbackRef.current !== playback) return;
        URL.revokeObjectURL(playback.url);
        playback.url = playback.audio = playback.finish = null;
      }
      stopSpeaking();
    } catch (error) {
      if (playbackRef.current === playback) {
        stopSpeaking();
        setError(error.message);
      }
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Farm AI Assistant</Text>
      <Text style={styles.label}>Answer language · ask in any language</Text>
      <View style={styles.row}>
        {Object.entries(languages).map(([value, option]) => (
          <TouchableOpacity key={value} accessibilityRole="button" accessibilityState={{ selected: language === value }}
            disabled={busy} onPress={() => {
              stopSpeaking();
              setLanguage(value);
              setAnswer(null);
              setError('');
            }} style={[styles.language, language === value && styles.selected]}>
            <Text style={styles.label}>{option.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TextInput style={styles.input} accessibilityLabel="Farm question" placeholder="Ask about your crops"
        maxLength={1500} multiline value={question} onChangeText={setQuestion} />
      <View style={styles.row}>
        <Action label="Ask AI" onPress={ask} disabled={busy || question.trim().length < 2} />
        <Action label="Microphone" onPress={listen} disabled={busy} />
      </View>
      {busy && <ActivityIndicator color={AppTheme.colors.primary} accessibilityLabel="Preparing answer" />}
      {answer && <View style={styles.card}>
        <Text selectable style={styles.answer}>{answer.answer}</Text>
        {answer.sources?.map(source => (
          <Text key={source.url} accessibilityRole="link" onPress={() => Linking.openURL(source.url)} style={styles.source}>
            {source.title}
          </Text>
        ))}
        <View style={styles.row}>
          <Action label="Read aloud" onPress={speak} />
          <Action label="Stop speaking" onPress={stopSpeaking} disabled={!speechStatus} />
        </View>
        {!!speechStatus && <Text accessibilityLiveRegion="polite">{speechStatus}</Text>}
      </View>}
      {!!error && <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 12, backgroundColor: AppTheme.colors.background },
  title: { fontSize: 24, fontWeight: '800', color: AppTheme.colors.primaryDark },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  label: { color: AppTheme.colors.textDark, fontWeight: '600' },
  language: { padding: 11, borderRadius: 10, backgroundColor: AppTheme.colors.surface },
  selected: { backgroundColor: '#C8E6C9' },
  input: { backgroundColor: 'white', borderWidth: 1, borderColor: AppTheme.colors.border,
    borderRadius: 12, padding: 12, minHeight: 92, textAlignVertical: 'top' },
  button: { backgroundColor: AppTheme.colors.primaryDark, padding: 12, borderRadius: 10 },
  buttonText: { color: 'white', fontWeight: '700' },
  disabled: { opacity: 0.5 },
  card: { padding: 14, backgroundColor: 'white', borderRadius: 12, gap: 10 },
  answer: { fontSize: 16, lineHeight: 24, color: AppTheme.colors.textDark },
  source: { fontSize: 13, color: AppTheme.colors.primaryDark, textDecorationLine: 'underline' },
  error: { color: '#A32020', fontWeight: '600' },
});
