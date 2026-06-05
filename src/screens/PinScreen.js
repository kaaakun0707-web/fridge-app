import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, Animated } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useApp } from '../utils/AppContext';

export default function PinScreen({ onSuccess, onCancel }) {
  const { pin } = useApp();
  const [buf, setBuf] = useState('');
  const [error, setError] = useState('');
  const shakeAnim = useState(new Animated.Value(0))[0];

  const shake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 6, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start();
  };

  const input = (d) => {
    if (buf.length >= 4) return;
    const next = buf + d;
    setBuf(next);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (next.length === 4) {
      setTimeout(() => {
        if (next === pin) {
          setBuf('');
          onSuccess();
        } else {
          shake();
          setError('PINが違います');
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          setTimeout(() => { setBuf(''); setError(''); }, 800);
        }
      }, 100);
    }
  };

  const del = () => {
    setBuf(b => b.slice(0, -1));
    setError('');
  };

  const KEYS = ['1','2','3','4','5','6','7','8','9','','0','⌫'];

  return (
    <View style={s.container}>
      <Text style={s.icon}>🔐</Text>
      <Text style={s.title}>設定ロック</Text>
      <Text style={s.sub}>4桁のPINを入力してください</Text>

      <Animated.View style={[s.dots, { transform: [{ translateX: shakeAnim }] }]}>
        {[0,1,2,3].map(i => (
          <View key={i} style={[s.dot, i < buf.length && s.dotFilled]} />
        ))}
      </Animated.View>

      <Text style={s.error}>{error}</Text>

      <View style={s.pad}>
        {KEYS.map((k, i) => (
          k === '' ? <View key={i} style={s.keyEmpty} /> :
          k === '⌫' ? (
            <Pressable key={i} style={s.key} onPress={del}>
              <Text style={[s.keyText, { color: '#888' }]}>⌫</Text>
            </Pressable>
          ) : (
            <Pressable key={i} style={s.key} onPress={() => input(k)}>
              <Text style={s.keyText}>{k}</Text>
            </Pressable>
          )
        ))}
      </View>

      {onCancel && (
        <Pressable onPress={onCancel} style={{ marginTop: 20 }}>
          <Text style={{ color: '#666', fontSize: 13 }}>← 戻る</Text>
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f0f0f', alignItems: 'center', justifyContent: 'center', padding: 32 },
  icon:  { fontSize: 48, marginBottom: 20 },
  title: { fontSize: 20, fontWeight: '900', color: '#f0f0f0', marginBottom: 6 },
  sub:   { fontSize: 13, color: '#888', marginBottom: 32, textAlign: 'center' },
  dots:  { flexDirection: 'row', gap: 16, marginBottom: 8 },
  dot:   { width: 18, height: 18, borderRadius: 9, backgroundColor: '#202020', borderWidth: 2, borderColor: '#333' },
  dotFilled: { backgroundColor: '#FF5252', borderColor: '#FF5252' },
  error: { fontSize: 13, color: '#FF5252', marginBottom: 24, minHeight: 20 },
  pad:   { display: 'flex', flexDirection: 'row', flexWrap: 'wrap', width: 264, gap: 10 },
  key:   { width: 78, height: 64, backgroundColor: '#181818', borderWidth: 1, borderColor: '#333',
    borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  keyEmpty: { width: 78, height: 64 },
  keyText: { fontSize: 22, fontWeight: '700', color: '#f0f0f0' },
});
