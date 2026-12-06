import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { KeyboardAvoidingView, StatusBar } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Calculator } from './src/screens/CalculatorScreen';
import { makeStyles } from './src/theme/styles';
import { THEMES, THEME_KEY, ThemeContext } from './src/theme/themes';
import { RebarProProvider } from './src/pro/RebarProContext';

export default function App() {
  const [themeKey, setTheme] = useState('sunset');
  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY).then((key) => { if (THEMES[key]) setTheme(key); }).catch(() => {});
  }, []);
  const setThemeKey = (key) => {
    setTheme(key);
    AsyncStorage.setItem(THEME_KEY, key).catch(() => {});
  };
  const theme = THEMES[themeKey];
  const styles = makeStyles(theme);
  return (
    <ThemeContext.Provider value={{ styles, theme, themeKey, setThemeKey }}>
      <RebarProProvider>
        <SafeAreaProvider>
          <StatusBar barStyle={theme.dark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />
          <SafeAreaView style={styles.screen}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding"><Calculator /></KeyboardAvoidingView>
          </SafeAreaView>
        </SafeAreaProvider>
      </RebarProProvider>
    </ThemeContext.Provider>
  );
}
