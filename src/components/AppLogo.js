import React from 'react';
import { Image } from 'react-native';

export function AppLogo({ size = 40 }) {
  return (
    <Image
      source={require('../../assets/icon.png')}
      style={{ width: size, height: size, borderRadius: size * 0.22 }}
    />
  );
}
