import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PRO_KEY = 'rebar_pro_unlocked';

export function usePro() {
  const [isPro, setIsPro] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(PRO_KEY).then((v) => {
      if (v === 'true') setIsPro(true);
    }).catch(() => {});
  }, []);

  const setProStatus = (val) => {
    const next = Boolean(val);
    setIsPro(next);
    AsyncStorage.setItem(PRO_KEY, next ? 'true' : 'false').catch(() => {});
  };

  return { isPro, setProStatus };
}
