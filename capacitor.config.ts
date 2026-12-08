import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.aetherglen.chronicles',
  appName: 'Aetherglen Chronicles',
  webDir: 'dist',
  backgroundColor: '#141728',
  loggingBehavior: 'none',
  android: {
    backgroundColor: '#141728',
  },
};

export default config;