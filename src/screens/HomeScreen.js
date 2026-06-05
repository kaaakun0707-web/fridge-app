import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, Pressable, Linking, Alert,
  Vibration, Animated, ScrollView, Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import * as SMS from 'expo-sms';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useFocusEffect } from '@react-navigation/native';
import { useApp } from '../utils/AppContext';
import { buildSmsBody } from '../utils/sms';

const TAP_WINDOW = 2200;

export default function HomeScreen() {
  const app = useApp();
  const [phase, setPhase]             = useState('idle'); // idle | calling
  const [tapCount, setTapCount]       = useState(0);
  const [stepIdx, setStepIdx]         = useState(0);
  const [loopCount, setLoopCount]     = useState(0);
  const [noAnswerLeft, setNoAnswerLeft] = useState(0);
  const [holdProgress, setHoldProgress] = useState(0); // 0~1

  const tapTimer     = useRef(null);
  const noAnswerRef  = useRef(null);
  const holdTimer    = useRef(null);
  const holdRaf      = useRef(null);
  const holdStart    = useRef(null);
  const scaleAnim    = useRef(new Animated.Value(1)).current;

  useFocusEffect(useCallback(() => {
    // 戻ってきたときにリセット
  }, []));

  // ─── ボタン押下ハンドラ ───
  const handlePressIn = useCallback(() => {
    if (phase !== 'idle') return;
    const { method, holdSec } = app;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Animated.spring(scaleAnim, { toValue: 0.94, useNativeDriver: true, speed: 50 }).start();

    if (method === 'hold') {
      holdStart.current = Date.now();
      setHoldProgress(0);
      const tick = () => {
        const elapsed = Date.now() - holdStart.current;
        const pct = Math.min(elapsed / (holdSec * 1000), 1);
        setHoldProgress(pct);
        if (pct < 1) {
          holdRaf.current = requestAnimationFrame(tick);
        } else {
          triggerCall();
        }
      };
      holdRaf.current = requestAnimationFrame(tick);
    }
  }, [phase, app]);

  const handlePressOut = useCallback(() => {
    if (app.method !== 'hold') return;
    cancelAnimationFrame(holdRaf.current);
    holdStart.current = null;
    setHoldProgress(0);
    Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();
  }, [app.method]);

  const handlePress = useCallback(() => {
    if (phase !== 'idle') return;
    const { method } = app;
    if (method === 'hold') return;

    const required = method === 'tap1' ? 1 : method === 'tap2' ? 2 : 3;
    clearTimeout(tapTimer.current);

    setTapCount(prev => {
      const next = prev + 1;
      if (next >= required) {
        setTimeout(() => triggerCall(), 60);
        return 0;
      }
      tapTimer.current = setTimeout(() => setTapCount(0), TAP_WINDOW);
      return next;
    });
  }, [phase, app]);

  const triggerCall = useCallback(() => {
    Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();
    setHoldProgress(0);
    setTapCount(0);
    clearTimeout(tapTimer.current);
    startCallSequence(0, 0);
  }, [app]);

  // ─── 発信シーケンス ───
  const startCallSequence = useCallback(async (sIdx, loop) => {
    const { pattern, afterLast, contacts, person } = app;

    if (sIdx >= pattern.length) {
      if (afterLast === 'loop') {
        startCallSequence(0, loop + 1);
      } else {
        Alert.alert('通報終了', '全員に繋がりませんでした。');
        resetToIdle();
      }
      return;
    }

    const step    = pattern[sIdx];
    const contact = contacts[step.ci];
    if (!contact || !contact.phone) {
      startCallSequence(sIdx + 1, loop);
      return;
    }

    setPhase('calling');
    setStepIdx(sIdx);
    setLoopCount(loop);
    setNoAnswerLeft(step.sec);
    activateKeepAwakeAsync();
    Vibration.vibrate([0, 300, 200, 300]);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

    // ① SMS送信（最初の発信のみ）
    if (sIdx === 0 && loop === 0) {
      const isAvailable = await SMS.isAvailableAsync();
      if (isAvailable) {
        const body = buildSmsBody(person);
        await SMS.sendSMSAsync([contact.phone.replace(/[^\d+]/g, '')], body);
      }
    }

    // ② 電話発信（スピーカー自動ONはネイティブモジュール経由）
    const phone = contact.phone.replace(/[^\d+]/g, '');
    Linking.openURL(`tel:${phone}`);

    // ③ スピーカーON（Androidのみ・RNのAudioManagerを直接呼ぶ）
    if (Platform.OS === 'android') {
      try {
        const { NativeModules } = require('react-native');
        // Expo Managed ではネイティブモジュール直接呼び出し不可のため
        // expo-av の AudioSession 経由で代替
        const { Audio } = require('expo-av');
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
          staysActiveInBackground: true,
          shouldDuckAndroid: false,
          playThroughEarpieceAndroid: false, // ← スピーカー出力
        });
      } catch (e) {
        console.log('Speaker mode:', e);
      }
    }

    // ④ 応答なしカウントダウン
    let left = step.sec;
    clearInterval(noAnswerRef.current);
    noAnswerRef.current = setInterval(() => {
      left -= 1;
      setNoAnswerLeft(left);
      if (left <= 0) {
        clearInterval(noAnswerRef.current);
        startCallSequence(sIdx + 1, loop);
      }
    }, 1000);
  }, [app]);

  const handleConnected = useCallback(() => {
    clearInterval(noAnswerRef.current);
    deactivateKeepAwake();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert('通報完了', '通報先に繋がりました。');
    resetToIdle();
  }, []);

  const handleStop = useCallback(() => {
    Alert.alert('通報を中止しますか？', '', [
      { text: 'いいえ', style: 'cancel' },
      { text: '中止する', style: 'destructive', onPress: () => {
        clearInterval(noAnswerRef.current);
        deactivateKeepAwake();
        resetToIdle();
      }},
    ]);
  }, []);

  const resetToIdle = () => {
    clearInterval(noAnswerRef.current);
    clearTimeout(tapTimer.current);
    cancelAnimationFrame(holdRaf.current);
    holdStart.current = null;
    setPhase('idle');
    setTapCount(0);
    setStepIdx(0);
    setLoopCount(0);
    setNoAnswerLeft(0);
    setHoldProgress(0);
    deactivateKeepAwake();
  };

  const { method, holdSec, pattern, contacts, afterLast, btn1, btn2 } = app;
  const required = method === 'tap1' ? 1 : method === 'tap2' ? 2 : 3;

  const hintText = method === 'hold'
    ? `${holdSec}秒長押しで通報する`
    : method === 'tap1' ? '１回タップで通報する'
    : method === 'tap2' ? '２回タップで通報する'
    : '３回タップで通報する';

  // ─── 発信中画面 ───
  if (phase === 'calling') {
    const step    = pattern[stepIdx] || {};
    const contact = contacts[step.ci] || {};
    return (
      <View style={s.callingBg}>
        {loopCount > 0 && (
          <Text style={s.loopBadge}>🔄 {loopCount + 1}周目</Text>
        )}
        <Text style={s.callingStepInfo}>STEP {stepIdx + 1} / {pattern.length}</Text>
        <View style={s.callingAvatar}><Text style={{ fontSize: 48 }}>📞</Text></View>
        <Text style={s.callingTitle}>発信中</Text>
        <Text style={s.callingSub}>接続しています…</Text>

        <View style={s.noAnswerBar}>
          <Text style={s.noAnswerLabel}>応答なしで次へ切替</Text>
          <View style={s.noAnswerTrack}>
            <View style={[s.noAnswerFill, {
              width: step.sec > 0 ? `${(noAnswerLeft / step.sec) * 100}%` : '100%'
            }]} />
          </View>
          <Text style={s.noAnswerNum}>{noAnswerLeft}</Text>
        </View>

        <View style={s.callActions}>
          <Pressable style={s.connectedBtn} onPress={handleConnected}>
            <Text style={s.connectedBtnText}>✅ 繋がった</Text>
          </Pressable>
          <Pressable style={s.stopBtn} onPress={handleStop}>
            <Text style={s.stopBtnText}>⏹ 中止</Text>
          </Pressable>
        </View>

        <View style={s.queueWrap}>
          <Text style={s.queueTitle}>発信パターン</Text>
          {pattern.map((p, i) => {
            const isCur  = i === stepIdx;
            const isDone = i < stepIdx;
            return (
              <View key={i} style={[s.queueItem, isCur && s.queueItemActive, isDone && s.queueItemDone]}>
                <View style={[s.queueN, isCur && s.queueNActive]}>
                  <Text style={[s.queueNText, isCur && { color: '#fff' }]}>{i + 1}</Text>
                </View>
                <Text style={[s.queueLabel, isCur && { color: 'rgba(255,255,255,0.5)' }]}>
                  通報先 {p.ci + 1}
                </Text>
                <Text style={s.queueSec}>{p.sec}秒</Text>
                {isCur  && <Text style={s.tagCalling}>発信中</Text>}
                {isDone && <Text style={s.tagDone}>済</Text>}
              </View>
            );
          })}
        </View>
      </View>
    );
  }

  // ─── メイン画面 ───
  return (
    <ScrollView contentContainerStyle={s.container} bounces={false}>

      {/* 非常ボタン */}
      <View style={s.btnZone}>
        <Pressable
          onPress={handlePress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          android_disableSound
        >
          <Animated.View style={[s.sosBtn, { transform: [{ scale: scaleAnim }] }]}>
            {/* 長押しプログレスリング */}
            {method === 'hold' && holdProgress > 0 && (
              <View style={s.holdProgressWrap}>
                <View style={[s.holdProgressArc, {
                  borderTopColor: 'rgba(255,255,255,0.9)',
                  transform: [{ rotate: `${holdProgress * 360}deg` }],
                }]} />
              </View>
            )}
            <Text style={s.sosKanji}>非常</Text>
            <Text style={s.sosSub}>EMERGENCY</Text>
          </Animated.View>
        </Pressable>

        {/* タップドット */}
        {(method === 'tap2' || method === 'tap3') && (
          <View style={s.tapDots}>
            {Array.from({ length: required }).map((_, i) => (
              <View key={i} style={[s.tapDot, i < tapCount && s.tapDotLit]} />
            ))}
          </View>
        )}

        <Text style={s.btnHint}>
          {tapCount > 0 && method !== 'hold'
            ? `あと ${required - tapCount} 回`
            : hintText}
        </Text>
      </View>

      {/* クイックボタン */}
      <View style={s.quickGrid}>
        <Pressable style={[s.quickCard, s.quickTeal]}
          onPress={() => btn1.url ? Linking.openURL(btn1.url) : null}>
          <Text style={s.quickIcon}>🏥</Text>
          <Text style={s.quickLabel}>{btn1.label || '救急ネット'}</Text>
        </Pressable>
        <Pressable style={[s.quickCard, s.quickBlue]}
          onPress={async () => {
            if (!btn2.phone) return;
            const avail = await SMS.isAvailableAsync();
            if (avail) {
              const body = buildSmsBody(app.person);
              await SMS.sendSMSAsync([btn2.phone.replace(/[^\d+]/g, '')], body);
            }
          }}>
          <Text style={s.quickIcon}>👨‍👩‍👧</Text>
          <Text style={s.quickLabel}>{btn2.label || '家族に連絡'}</Text>
        </Pressable>
      </View>

    </ScrollView>
  );
}

const RED = '#E53935', BG = '#0f0f0f', BG2 = '#181818', BG3 = '#202020';
const LINE = '#2a2a2a', LINE2 = '#333', TEXT = '#f0f0f0', MUTED = '#888';

const s = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: BG, alignItems: 'center', padding: 24, gap: 24 },

  // ── ボタン ──
  btnZone: { alignItems: 'center', gap: 16, paddingTop: 8 },
  sosBtn: {
    width: 188, height: 188, borderRadius: 94,
    backgroundColor: RED,
    background: undefined,
    justifyContent: 'center', alignItems: 'center', gap: 4,
    shadowColor: RED, shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.55, shadowRadius: 24, elevation: 18,
    borderWidth: 4, borderColor: '#FF5252',
    position: 'relative', overflow: 'hidden',
  },
  holdProgressWrap: {
    position: 'absolute', inset: 0, borderRadius: 94,
    borderWidth: 5, borderColor: 'transparent',
  },
  holdProgressArc: {
    position: 'absolute', inset: -5, borderRadius: 94,
    borderWidth: 5, borderColor: 'transparent',
    borderTopColor: 'rgba(255,255,255,0.85)',
  },
  sosKanji: { fontSize: 50, fontWeight: '900', color: '#fff', letterSpacing: 4 },
  sosSub: { fontSize: 10, color: 'rgba(255,255,255,0.55)', letterSpacing: 2 },

  tapDots: { flexDirection: 'row', gap: 12 },
  tapDot: { width: 13, height: 13, borderRadius: 7, backgroundColor: BG3, borderWidth: 1.5, borderColor: LINE2 },
  tapDotLit: { backgroundColor: '#FF5252', borderColor: '#FF5252' },
  btnHint: { fontSize: 12, color: MUTED, letterSpacing: 0.5 },

  // ── クイックボタン ──
  quickGrid: { flexDirection: 'row', gap: 10, width: '100%' },
  quickCard: { flex: 1, backgroundColor: BG2, borderRadius: 14, borderWidth: 1,
    borderColor: LINE, padding: 16, alignItems: 'center', gap: 8 },
  quickTeal: { borderColor: 'rgba(0,137,123,0.4)' },
  quickBlue: { borderColor: 'rgba(25,118,210,0.4)' },
  quickIcon: { fontSize: 26 },
  quickLabel: { fontSize: 12, fontWeight: '700', color: TEXT, textAlign: 'center' },

  // ── 発信中 ──
  callingBg: { flex: 1, backgroundColor: '#070c14', alignItems: 'center',
    justifyContent: 'center', padding: 24, gap: 0 },
  loopBadge: { fontSize: 11, color: '#42A5F5', letterSpacing: 2, marginBottom: 14 },
  callingStepInfo: { fontSize: 10, color: 'rgba(66,165,245,0.55)', letterSpacing: 2, marginBottom: 6 },
  callingAvatar: { width: 110, height: 110, borderRadius: 55,
    backgroundColor: '#0d1f33', justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  callingTitle: { fontSize: 22, fontWeight: '900', color: 'rgba(255,255,255,0.2)',
    fontStyle: 'italic', marginBottom: 4 },
  callingSub: { fontSize: 13, color: 'rgba(66,165,245,0.65)', marginBottom: 22 },

  noAnswerBar: { width: '100%', maxWidth: 250, marginBottom: 24, alignItems: 'center' },
  noAnswerLabel: { fontSize: 11, color: MUTED, marginBottom: 6 },
  noAnswerTrack: { width: '100%', height: 4, backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 2, overflow: 'hidden', marginBottom: 6 },
  noAnswerFill: { height: '100%', backgroundColor: '#FF5252', borderRadius: 2 },
  noAnswerNum: { fontSize: 34, fontWeight: '700', color: '#FF5252' },

  callActions: { flexDirection: 'row', gap: 12, width: '100%', maxWidth: 290, marginBottom: 22 },
  connectedBtn: { flex: 1, backgroundColor: '#1B5E20', borderRadius: 14, padding: 15, alignItems: 'center' },
  connectedBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  stopBtn: { flex: 1, backgroundColor: '#252525', borderRadius: 14, padding: 15,
    alignItems: 'center', borderWidth: 1, borderColor: LINE2 },
  stopBtnText: { color: MUTED, fontWeight: '700', fontSize: 14 },

  queueWrap: { width: '100%', maxWidth: 290, gap: 5 },
  queueTitle: { fontSize: 10, color: MUTED, letterSpacing: 2, marginBottom: 4 },
  queueItem: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8,
    borderRadius: 9, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)',
    backgroundColor: 'rgba(255,255,255,0.03)' },
  queueItemActive: { borderColor: RED, backgroundColor: 'rgba(229,57,53,0.1)' },
  queueItemDone: { opacity: 0.35 },
  queueN: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#222',
    justifyContent: 'center', alignItems: 'center' },
  queueNActive: { backgroundColor: RED },
  queueNText: { fontSize: 10, fontWeight: '700', color: MUTED },
  queueLabel: { flex: 1, fontSize: 12, color: MUTED, fontStyle: 'italic' },
  queueSec: { fontSize: 11, color: '#555' },
  tagCalling: { fontSize: 10, fontWeight: '700', color: '#FF5252' },
  tagDone: { fontSize: 10, fontWeight: '700', color: '#43A047' },
});
