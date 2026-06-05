import React, { createContext, useContext, useState, useEffect } from 'react';
import { loadAll, saveAll as storageSaveAll, DEFAULT_CONTACTS, DEFAULT_PATTERN, DEFAULT_PERSON, DEFAULT_BTN1, DEFAULT_BTN2 } from '../utils/storage';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [ready, setReady]       = useState(false);
  const [contacts, setContacts] = useState(DEFAULT_CONTACTS);
  const [pattern, setPattern]   = useState(DEFAULT_PATTERN);
  const [afterLast, setAfterLast] = useState('loop');
  const [btn1, setBtn1]         = useState(DEFAULT_BTN1);
  const [btn2, setBtn2]         = useState(DEFAULT_BTN2);
  const [method, setMethod]     = useState('tap3');
  const [holdSec, setHoldSec]   = useState(2);
  const [pin, setPin]           = useState('0000');
  const [person, setPerson]     = useState(DEFAULT_PERSON);

  useEffect(() => {
    loadAll().then(d => {
      setContacts(d.contacts);
      setPattern(d.pattern);
      setAfterLast(d.afterLast);
      setBtn1(d.btn1);
      setBtn2(d.btn2);
      setMethod(d.method);
      setHoldSec(d.holdSec);
      setPin(d.pin);
      setPerson(d.person);
      setReady(true);
    });
  }, []);

  const save = async (updates = {}) => {
    const next = {
      contacts, pattern, afterLast, btn1, btn2,
      method, holdSec, pin, person, ...updates,
    };
    if (updates.contacts)  setContacts(updates.contacts);
    if (updates.pattern)   setPattern(updates.pattern);
    if (updates.afterLast) setAfterLast(updates.afterLast);
    if (updates.btn1)      setBtn1(updates.btn1);
    if (updates.btn2)      setBtn2(updates.btn2);
    if (updates.method)    setMethod(updates.method);
    if (updates.holdSec !== undefined) setHoldSec(updates.holdSec);
    if (updates.pin)       setPin(updates.pin);
    if (updates.person)    setPerson(updates.person);
    await storageSaveAll(next);
  };

  return (
    <AppContext.Provider value={{
      ready, contacts, pattern, afterLast, btn1, btn2,
      method, holdSec, pin, person, save,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);
