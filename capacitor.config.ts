import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.replap.app',
  appName: 'RepLap',
  webDir: 'dist',
  plugins: {
    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ['google.com', 'apple.com'],
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_notification',
      iconColor: '#000000',
    },
  },
};

export default config;
