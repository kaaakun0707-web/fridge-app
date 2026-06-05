import AsyncStorage from '@react-native-async-storage/async-storage';

const K = {
  CONTACTS:  'a_contacts',
  PATTERN:   'a_pattern',
  AFTERLAST: 'a_afterLast',
  BTN1:      'a_btn1',
  BTN2:      'a_btn2',
  METHOD:    'a_method',
  HOLD_SEC:  'a_holdSec',
  PIN:       'a_pin',
  PERSON:    'a_person',
};

export const DEFAULT_CONTACTS = Array.from({ length: 5 }, (_, i) => ({
  id: String(i), name: '', phone: '',
}));

export const DEFAULT_PATTERN = [
  { ci: 0, sec: 4 },
  { ci: 1, sec: 4 },
];

export const DEFAULT_PERSON = {
  name: '', kana: '', birth: '', gender: '',
  address: '', room: '', tel: '',
  family: '', emergency: '',
  doctor: '', hospital: '',
  history: '', meds: '', allergy: '', blood: '', notes: '',
};

export const DEFAULT_BTN1 = { label: '救急ネット', url: 'https://www.qq.pref.gifu.lg.jp/' };
export const DEFAULT_BTN2 = { label: '家族に連絡', phone: '' };

async function get(key, fallback) {
  try {
    const v = await AsyncStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch { return fallback; }
}
async function set(key, val) {
  try { await AsyncStorage.setItem(key, JSON.stringify(val)); } catch {}
}

export async function loadAll() {
  const [contacts, pattern, afterLast, btn1, btn2, method, holdSec, pin, person] =
    await Promise.all([
      get(K.CONTACTS,  DEFAULT_CONTACTS),
      get(K.PATTERN,   DEFAULT_PATTERN),
      get(K.AFTERLAST, 'loop'),
      get(K.BTN1,      DEFAULT_BTN1),
      get(K.BTN2,      DEFAULT_BTN2),
      get(K.METHOD,    'tap3'),
      get(K.HOLD_SEC,  2),
      get(K.PIN,       '0000'),
      get(K.PERSON,    DEFAULT_PERSON),
    ]);
  return { contacts, pattern, afterLast, btn1, btn2, method, holdSec, pin, person };
}

export async function saveAll(data) {
  await Promise.all([
    set(K.CONTACTS,  data.contacts),
    set(K.PATTERN,   data.pattern),
    set(K.AFTERLAST, data.afterLast),
    set(K.BTN1,      data.btn1),
    set(K.BTN2,      data.btn2),
    set(K.METHOD,    data.method),
    set(K.HOLD_SEC,  data.holdSec),
    set(K.PIN,       data.pin),
    set(K.PERSON,    data.person),
  ]);
}
