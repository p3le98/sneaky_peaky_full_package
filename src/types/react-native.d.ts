declare module 'react-native' {
  export const Platform: {
    OS: 'ios' | 'android' | 'windows' | 'macos' | 'web';
    Version: number;
    select: <T>(specifics: { [platform: string]: T }) => T;
  };
} 