import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TextInput, ScrollView,
  Pressable, Alert, Switch, Modal, KeyboardAvoidingView, Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from '@react-navigation/native';
import { useApp } from '../utils/AppContext';
import PinScreen from './PinScreen';

export default function SettingsScreen() {
  const app = useApp();
  const [unlocked, setUnlocked] = useState(false);

  // local edit state
  const [contacts, setContacts] = useState(app.contacts);
  const [pattern, setPattern]   = useState(app.pattern);
  const [afterLast, setAfterLast] = useState(app.afterLast);
  const [btn1, setBtn1]         = useState(app.btn1);
  const [btn2, setBtn2]         = useState(app.btn2);
  const [method, setMethodL]    = useState(app.method);
  const [holdSec, setHoldSecL]  = useState(app.holdSec);
  const [person, setPerson]     = useState(app.person);
  const [saved, setSaved]       = useState(false);

  // PIN change modal
  const [showPinModal, setShowPinModal] = useState(false);
  const [newPin, setNewPin]             = useState('');
  const [pinStep, setPinStep]           = useState('new'); // 'new' | 'confirm'
  const [pinBuf, setPinBuf]             = useState('');
  const [pinErr, setPinErr]             = useState('');

  useFocusEffect(useCallback(() => {
    setUnlocked(false);
    setContacts(app.contacts);
    setPattern(app.pattern);
    setAfterLast(app.afterLast);
    setBtn1(app.btn1); setBtn2(app.btn2);
    setMethodL(app.method); setHoldSecL(app.holdSec);
    setPerson(app.person);
  }, [app.contacts, app.pattern, app.afterLast, app.btn1, app.btn2, app.method, app.holdSec, app.person]));

  if (!unlocked) {
    return <PinScreen onSuccess={() => setUnlocked(true)} />;
  }

  const updatePerson = (key, val) => setPerson(p => ({ ...p, [key]: val }));
  const updateContact = (i, key, val) => {
    setContacts(prev => {
      const next = [...prev];
      next[i] = { ...next[i], [key]: val };
      return next;
    });
  };

  const handleSave = async () => {
    await app.save({ contacts, pattern, afterLast, btn1, btn2,
      method, holdSec, person });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSaved(true);
    setTimeout(() => setSaved(false), 2200);
  };

  // パターン操作
  const addStep    = () => setPattern(p => [...p, { ci: 0, sec: 4 }]);
  const removeStep = (i) => {
    if (pattern.length <= 1) { Alert.alert('', '最低1ステップ必要です'); return; }
    setPattern(p => p.filter((_, idx) => idx !== i));
  };
  const moveStep   = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= pattern.length) return;
    setPattern(p => { const n=[...p]; [n[i],n[j]]=[n[j],n[i]]; return n; });
  };
  const changeCI   = (i, dir) => {
    setPattern(p => {
      const n=[...p];
      n[i]={...n[i], ci: Math.max(0, Math.min(4, n[i].ci + dir))};
      return n;
    });
  };
  const changeSec  = (i, dir) => {
    setPattern(p => {
      const n=[...p];
      n[i]={...n[i], sec: Math.max(1, Math.min(999, n[i].sec + dir))};
      return n;
    });
  };
  const applyPreset = (name) => {
    if (name==='1')    setPattern([{ci:0,sec:4}]);
    if (name==='123')  setPattern([{ci:0,sec:4},{ci:1,sec:4},{ci:2,sec:4}]);
    if (name==='1212') setPattern([{ci:0,sec:4},{ci:1,sec:4},{ci:0,sec:4},{ci:1,sec:4}]);
  };

  // PIN変更
  const openPinChange = () => {
    setPinStep('new'); setPinBuf(''); setNewPin(''); setPinErr('');
    setShowPinModal(true);
  };
  const pinModalInput = (d) => {
    if (pinBuf.length >= 4) return;
    const next = pinBuf + d;
    setPinBuf(next);
    if (next.length === 4) {
      setTimeout(() => {
        if (pinStep === 'new') {
          setNewPin(next); setPinBuf(''); setPinStep('confirm'); setPinErr('');
        } else {
          if (next === newPin) {
            app.save({ pin: next });
            setShowPinModal(false);
            Alert.alert('✅ PINを変更しました');
          } else {
            setPinErr('一致しません。最初からやり直します。');
            setTimeout(() => {
              setPinStep('new'); setPinBuf(''); setNewPin(''); setPinErr('');
            }, 900);
          }
        }
      }, 100);
    }
  };

  const LABEL = { tap1:'👆 １回タップ', tap2:'✌️ ２回タップ', tap3:'🖖 ３回タップ', hold:'⏱️ 長押し' };

  return (
    <KeyboardAvoidingView style={{ flex:1, backgroundColor: BG }}
      behavior={Platform.OS==='ios'?'padding':undefined}>
      <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">

        {/* ── 通報方法 ── */}
        <Sec title="通報方法">
          <View style={s.methodGrid}>
            {['tap1','tap2','tap3','hold'].map(m => (
              <Pressable key={m} style={[s.methodOpt, method===m && s.methodOptActive]}
                onPress={() => setMethodL(m)}>
                <Text style={[s.methodText, method===m && { color: TEXT }]}>{LABEL[m]}</Text>
              </Pressable>
            ))}
          </View>
          {method === 'hold' && (
            <View style={s.holdRow}>
              <View style={{ flex:1 }}>
                <Text style={s.holdLabel}>長押し時間（秒）</Text>
                <Text style={s.holdSub}>何秒押したら通報するか</Text>
              </View>
              <View style={s.secCtrl}>
                <Pressable style={s.secArrow} onPress={() => setHoldSecL(v => Math.max(1,v-1))}>
                  <Text style={s.secArrowText}>－</Text>
                </Pressable>
                <Text style={s.secNum}>{holdSec}</Text>
                <Pressable style={s.secArrow} onPress={() => setHoldSecL(v => Math.min(10,v+1))}>
                  <Text style={s.secArrowText}>＋</Text>
                </Pressable>
              </View>
            </View>
          )}
        </Sec>

        {/* ── 本人情報 ── */}
        <Sec title="本人情報（通報時にSMSで自動送信）"
          note="通報先に自動送信されます。正確に入力してください。">
          <Card>
            <F label="氏名（フルネーム）" value={person.name} onChangeText={v=>updatePerson('name',v)} placeholder="田中 花子"/>
            <F label="読み仮名" value={person.kana} onChangeText={v=>updatePerson('kana',v)} placeholder="タナカ ハナコ"/>
            <F label="生年月日 / 年齢" value={person.birth} onChangeText={v=>updatePerson('birth',v)} placeholder="昭和40年5月3日 / 60歳"/>
            <F label="性別" value={person.gender} onChangeText={v=>updatePerson('gender',v)} placeholder="女性"/>
          </Card>
          <Card>
            <F label="住所（番地まで）" value={person.address} onChangeText={v=>updatePerson('address',v)} placeholder="岐阜県○○市○○町1-2-3"/>
            <F label="部屋番号・建物名" value={person.room} onChangeText={v=>updatePerson('room',v)} placeholder="○○マンション 203号室"/>
            <F label="電話番号" value={person.tel} onChangeText={v=>updatePerson('tel',v)} placeholder="090-0000-0000" kbType="phone-pad"/>
          </Card>
          <Card>
            <F label="家族構成" value={person.family} onChangeText={v=>updatePerson('family',v)} placeholder="夫（田中太郎・70歳）" multi/>
            <F label="緊急連絡先（氏名・続柄・電話番号）" value={person.emergency} onChangeText={v=>updatePerson('emergency',v)} placeholder="長男 田中一郎 090-1111-2222" multi/>
          </Card>
          <Card>
            <F label="かかりつけ医（病院名・電話）" value={person.doctor} onChangeText={v=>updatePerson('doctor',v)} placeholder="○○クリニック 058-000-0000" multi/>
            <F label="搬送希望病院" value={person.hospital} onChangeText={v=>updatePerson('hospital',v)} placeholder="第1：○○市民病院" multi/>
          </Card>
          <Card>
            <F label="既往歴・持病" value={person.history} onChangeText={v=>updatePerson('history',v)} placeholder="高血圧、糖尿病" multi/>
            <F label="服用中の薬" value={person.meds} onChangeText={v=>updatePerson('meds',v)} placeholder="ワーファリン" multi/>
            <F label="アレルギー" value={person.allergy} onChangeText={v=>updatePerson('allergy',v)} placeholder="ペニシリン系"/>
            <F label="血液型" value={person.blood} onChangeText={v=>updatePerson('blood',v)} placeholder="A型 Rh+"/>
            <F label="特記事項" value={person.notes} onChangeText={v=>updatePerson('notes',v)} placeholder="ペースメーカー装着" multi/>
          </Card>
        </Sec>

        {/* ── 通報先 ── */}
        <Sec title="通報先（最大５人）" note="発信中は名前・番号は画面に表示されません">
          {contacts.map((c, i) => (
            <View key={c.id} style={[s.contactCard, {marginBottom:8}]}>
              <View style={s.badge}><Text style={s.badgeText}>{i+1}</Text></View>
              <View style={{ flex:1, gap:6 }}>
                <TextInput style={s.input} value={c.name} placeholder={`名前 ${i+1}`}
                  placeholderTextColor={MUTED} onChangeText={v=>updateContact(i,'name',v)}/>
                <TextInput style={s.input} value={c.phone} placeholder="電話番号"
                  placeholderTextColor={MUTED} keyboardType="phone-pad"
                  onChangeText={v=>updateContact(i,'phone',v)}/>
              </View>
            </View>
          ))}
        </Sec>

        {/* ── 発信パターン ── */}
        <Sec title="発信パターン" note="同じ人を何度でも並べられます（例：1→2→1→2）">
          <View style={s.presetRow}>
            <Text style={s.presetLabel}>プリセット：</Text>
            {['1','123','1212'].map(n=>(
              <Pressable key={n} style={s.pill} onPress={()=>applyPreset(n)}>
                <Text style={s.pillText}>{n==='1'?'1のみ':n==='123'?'1→2→3':'1→2→1→2'}</Text>
              </Pressable>
            ))}
          </View>
          {pattern.map((step, i) => {
            const cName = contacts[step.ci]?.name || `通報先${step.ci+1}`;
            return (
              <View key={i} style={[s.stepCard, {marginBottom:8}]}>
                <View style={s.stepOrder}>
                  <Text style={s.stepNum}>{i+1}</Text>
                  <Pressable onPress={()=>moveStep(i,-1)}><Text style={s.stepArrow}>▲</Text></Pressable>
                  <Pressable onPress={()=>moveStep(i,1)}><Text style={s.stepArrow}>▼</Text></Pressable>
                </View>
                <View style={{ flex:1, gap:8 }}>
                  <Text style={s.sfLabel}>発信先</Text>
                  <View style={s.picker}>
                    <Pressable style={s.pickerArrow} onPress={()=>changeCI(i,-1)}>
                      <Text style={s.pickerArrowText}>‹</Text>
                    </Pressable>
                    <Text style={s.pickerVal}>{cName}</Text>
                    <Pressable style={s.pickerArrow} onPress={()=>changeCI(i,1)}>
                      <Text style={s.pickerArrowText}>›</Text>
                    </Pressable>
                  </View>
                  <Text style={s.sfLabel}>応答なし → 次へ（秒）</Text>
                  <View style={s.secCtrl}>
                    <Pressable style={s.secArrow} onPress={()=>changeSec(i,-1)}>
                      <Text style={s.secArrowText}>－</Text>
                    </Pressable>
                    <Text style={s.secNum}>{step.sec}</Text>
                    <Pressable style={s.secArrow} onPress={()=>changeSec(i,1)}>
                      <Text style={s.secArrowText}>＋</Text>
                    </Pressable>
                  </View>
                </View>
                <Pressable onPress={()=>removeStep(i)} style={{padding:4,alignSelf:'flex-start'}}>
                  <Text style={{fontSize:18,color:MUTED}}>✕</Text>
                </Pressable>
              </View>
            );
          })}
          <Pressable style={s.addStepBtn} onPress={addStep}>
            <Text style={s.addStepText}>＋ ステップを追加</Text>
          </Pressable>
        </Sec>

        {/* ── 最後の動作 ── */}
        <Sec title="全員に繋がらなかった場合">
          <View style={s.toggleRow}>
            <Pressable style={[s.toggleOpt, afterLast==='loop'&&s.toggleOptActive]}
              onPress={()=>setAfterLast('loop')}>
              <Text style={[s.toggleText, afterLast==='loop'&&{color:TEXT}]}>🔄 最初から繰り返す</Text>
            </Pressable>
            <Pressable style={[s.toggleOpt, afterLast==='stop'&&s.toggleOptActive]}
              onPress={()=>setAfterLast('stop')}>
              <Text style={[s.toggleText, afterLast==='stop'&&{color:TEXT}]}>⏹ 終了する</Text>
            </Pressable>
          </View>
        </Sec>

        {/* ── ボタン設定 ── */}
        <Sec title="ボタン設定">
          <Card>
            <F label="左ボタン ラベル" value={btn1.label} onChangeText={v=>setBtn1(b=>({...b,label:v}))} placeholder="救急ネット"/>
            <F label="左ボタン URL" value={btn1.url} onChangeText={v=>setBtn1(b=>({...b,url:v}))} placeholder="https://..." kbType="url"/>
          </Card>
          <Card>
            <F label="右ボタン ラベル" value={btn2.label} onChangeText={v=>setBtn2(b=>({...b,label:v}))} placeholder="家族に連絡"/>
            <F label="右ボタン 電話番号" value={btn2.phone} onChangeText={v=>setBtn2(b=>({...b,phone:v}))} placeholder="090-0000-0000" kbType="phone-pad"/>
          </Card>
        </Sec>

        {/* ── PINロック ── */}
        <Sec title="設定ロック（PIN）">
          <View style={s.pinRow}>
            <View style={{flex:1}}>
              <Text style={s.pinLabel}>🔐 PINを変更する</Text>
              <Text style={s.pinSub}>現在のPIN：●●●●</Text>
            </View>
            <Pressable style={s.pinChangeBtn} onPress={openPinChange}>
              <Text style={s.pinChangeBtnText}>変更</Text>
            </Pressable>
          </View>
        </Sec>

        <Pressable style={[s.saveBtn, saved&&s.saveBtnDone]} onPress={handleSave}>
          <Text style={s.saveBtnText}>{saved?'✅ 保存しました':'保存する'}</Text>
        </Pressable>

        <Text style={s.footNote}>
          生命の危険がある場合は{'\n'}119番・110番へ直接電話してください
        </Text>
        <View style={{height:30}}/>
      </ScrollView>

      {/* PIN変更モーダル */}
      <Modal visible={showPinModal} transparent animationType="fade">
        <View style={s.modalOverlay}>
          <View style={s.modalBox}>
            <Text style={s.modalTitle}>
              {pinStep==='new'?'新しいPINを入力':'もう一度入力（確認）'}
            </Text>
            <Text style={s.modalSub}>
              {pinStep==='new'?'4桁の数字を設定してください':'確認のため同じPINを入力してください'}
            </Text>
            <View style={s.modalDots}>
              {[0,1,2,3].map(i=>(
                <View key={i} style={[s.modalDot, i<pinBuf.length&&s.modalDotFilled]}/>
              ))}
            </View>
            <Text style={s.modalErr}>{pinErr}</Text>
            <View style={s.modalPad}>
              {['1','2','3','4','5','6','7','8','9','','0','⌫'].map((k,i)=>(
                k===''?<View key={i} style={s.modalKeyEmpty}/>:
                k==='⌫'?(
                  <Pressable key={i} style={s.modalKey} onPress={()=>setPinBuf(b=>b.slice(0,-1))}>
                    <Text style={[s.modalKeyText,{color:'#888'}]}>⌫</Text>
                  </Pressable>
                ):(
                  <Pressable key={i} style={s.modalKey} onPress={()=>pinModalInput(k)}>
                    <Text style={s.modalKeyText}>{k}</Text>
                  </Pressable>
                )
              ))}
            </View>
            <Pressable onPress={()=>setShowPinModal(false)}>
              <Text style={{color:'#666',fontSize:13,marginTop:8}}>キャンセル</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

// ── 小コンポーネント ──
const Sec = ({ title, note, children }) => (
  <View style={s.sec}>
    <Text style={s.secTitle}>{title}</Text>
    {note && <Text style={s.secNote}>{note}</Text>}
    {children}
  </View>
);

const Card = ({ children }) => <View style={s.card}>{children}</View>;

const F = ({ label, value, onChangeText, placeholder, multi, kbType }) => (
  <View style={{marginBottom:6}}>
    <Text style={s.fLabel}>{label}</Text>
    <TextInput style={[s.input, multi&&{height:72,textAlignVertical:'top'}]}
      value={value} onChangeText={onChangeText} placeholder={placeholder}
      placeholderTextColor={MUTED} keyboardType={kbType||'default'}
      multiline={multi} numberOfLines={multi?3:1}/>
  </View>
);

const RED='#E53935', BG='#0f0f0f', BG2='#181818', BG3='#202020';
const LINE='#2a2a2a', LINE2='#333', TEXT='#f0f0f0', MUTED='#666', MUTED2='#888';

const s = StyleSheet.create({
  container: { padding:18, gap:22 },
  sec:       { gap:10 },
  secTitle:  { fontSize:10, color:MUTED, letterSpacing:2 },
  secNote:   { fontSize:11, color:MUTED2, lineHeight:17, marginTop:-4 },
  card:      { backgroundColor:BG2, borderWidth:1, borderColor:LINE, borderRadius:14, padding:14, gap:0 },

  methodGrid: { flexDirection:'row', flexWrap:'wrap', gap:8 },
  methodOpt:  { flex:1, minWidth:'45%', backgroundColor:BG2, borderWidth:1.5, borderColor:LINE,
    borderRadius:12, padding:13, alignItems:'center' },
  methodOptActive: { borderColor:RED, backgroundColor:'rgba(229,57,53,0.14)' },
  methodText: { fontSize:13, fontWeight:'700', color:MUTED2 },

  holdRow:  { backgroundColor:BG2, borderWidth:1, borderColor:LINE, borderRadius:12,
    padding:14, flexDirection:'row', alignItems:'center', gap:0 },
  holdLabel:{ fontSize:14, fontWeight:'700', color:TEXT },
  holdSub:  { fontSize:11, color:MUTED2, marginTop:2 },

  secCtrl:      { flexDirection:'row', alignItems:'center' },
  secArrow:     { width:36, height:36, backgroundColor:BG3, borderWidth:1, borderColor:LINE2,
    borderRadius:6, justifyContent:'center', alignItems:'center' },
  secArrowText: { fontSize:20, color:TEXT, fontWeight:'300' },
  secNum:       { width:52, textAlign:'center', fontSize:20, fontWeight:'700', color:TEXT,
    backgroundColor:BG3, borderTopWidth:1, borderBottomWidth:1, borderColor:LINE2,
    paddingVertical:6 },

  fLabel: { fontSize:11, color:MUTED, marginBottom:3 },
  input:  { backgroundColor:BG3, borderWidth:1, borderColor:LINE2, borderRadius:8,
    padding:10, color:TEXT, fontSize:14 },

  contactCard: { backgroundColor:BG2, borderWidth:1, borderColor:LINE, borderRadius:14,
    padding:12, flexDirection:'row', alignItems:'center', gap:12 },
  badge:     { width:28, height:28, borderRadius:14, backgroundColor:RED,
    justifyContent:'center', alignItems:'center' },
  badgeText: { color:'#fff', fontWeight:'700', fontSize:12 },

  presetRow:   { flexDirection:'row', alignItems:'center', gap:8, flexWrap:'wrap', marginBottom:4 },
  presetLabel: { fontSize:11, color:MUTED2 },
  pill:        { backgroundColor:BG3, borderWidth:1, borderColor:LINE2, borderRadius:20,
    paddingHorizontal:12, paddingVertical:5 },
  pillText:    { fontSize:12, color:TEXT },

  stepCard:  { backgroundColor:BG2, borderWidth:1, borderColor:LINE, borderRadius:14,
    padding:12, flexDirection:'row', alignItems:'center', gap:10 },
  stepOrder: { alignItems:'center', gap:2 },
  stepNum:   { fontSize:18, fontWeight:'900', color:'#FF5252', width:24, textAlign:'center' },
  stepArrow: { fontSize:14, color:MUTED, padding:2 },
  sfLabel:   { fontSize:10, color:MUTED },
  picker:    { flexDirection:'row', alignItems:'center', backgroundColor:BG3,
    borderWidth:1, borderColor:LINE2, borderRadius:8, overflow:'hidden' },
  pickerArrow:     { paddingHorizontal:10, paddingVertical:6 },
  pickerArrowText: { fontSize:22, color:TEXT, fontWeight:'300' },
  pickerVal:       { flex:1, textAlign:'center', fontSize:13, fontWeight:'700', color:TEXT },

  addStepBtn:  { borderWidth:1.5, borderStyle:'dashed', borderColor:LINE2, borderRadius:12,
    padding:13, alignItems:'center' },
  addStepText: { color:MUTED2, fontSize:14, fontWeight:'700' },

  toggleRow:        { flexDirection:'row', gap:10 },
  toggleOpt:        { flex:1, backgroundColor:BG2, borderWidth:1.5, borderColor:LINE,
    borderRadius:12, padding:13, alignItems:'center' },
  toggleOptActive:  { borderColor:RED, backgroundColor:'rgba(229,57,53,0.14)' },
  toggleText:       { fontSize:13, fontWeight:'700', color:MUTED2, textAlign:'center' },

  pinRow:        { backgroundColor:BG2, borderWidth:1, borderColor:LINE, borderRadius:12,
    padding:14, flexDirection:'row', alignItems:'center' },
  pinLabel:      { fontSize:14, fontWeight:'700', color:TEXT },
  pinSub:        { fontSize:11, color:MUTED2, marginTop:3 },
  pinChangeBtn:  { backgroundColor:BG3, borderWidth:1, borderColor:LINE2, borderRadius:10,
    paddingHorizontal:16, paddingVertical:9 },
  pinChangeBtnText: { color:TEXT, fontSize:13, fontWeight:'700' },

  saveBtn:     { backgroundColor:RED, borderRadius:14, padding:16, alignItems:'center' },
  saveBtnDone: { backgroundColor:'#2E7D32' },
  saveBtnText: { color:'#fff', fontWeight:'700', fontSize:16, letterSpacing:1 },
  footNote:    { fontSize:11, color:MUTED, textAlign:'center', lineHeight:18 },

  // modal
  modalOverlay: { flex:1, backgroundColor:'rgba(0,0,0,0.85)', justifyContent:'center', alignItems:'center' },
  modalBox:     { backgroundColor:BG2, borderWidth:1, borderColor:LINE2, borderRadius:20,
    padding:28, width:'88%', alignItems:'center', gap:12 },
  modalTitle:   { fontSize:17, fontWeight:'900', color:TEXT },
  modalSub:     { fontSize:12, color:MUTED2, textAlign:'center' },
  modalDots:    { flexDirection:'row', gap:14 },
  modalDot:     { width:16, height:16, borderRadius:8, backgroundColor:BG3,
    borderWidth:2, borderColor:LINE2 },
  modalDotFilled: { backgroundColor:'#FF5252', borderColor:'#FF5252' },
  modalErr:     { fontSize:12, color:'#FF5252', minHeight:18, textAlign:'center' },
  modalPad:     { flexDirection:'row', flexWrap:'wrap', width:238, gap:8 },
  modalKey:     { width:68, height:56, backgroundColor:BG3, borderWidth:1, borderColor:LINE2,
    borderRadius:12, justifyContent:'center', alignItems:'center' },
  modalKeyEmpty: { width:68, height:56 },
  modalKeyText:  { fontSize:20, fontWeight:'700', color:TEXT },
});
