import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.simplemaths.kids',
  appName: 'SimpleMaths',
  webDir: 'dist',
  android: {
    backgroundColor: '#e0f2fe',
    allowMixedContent: false,
  },
  plugins: {
    StatusBar: {
      style: 'LIGHT',
      backgroundColor: '#38bdf8',
    },
  },
};

export default config;
