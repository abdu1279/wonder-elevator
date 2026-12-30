import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.wonderelevator.game',
  appName: 'Wonder Elevator',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
