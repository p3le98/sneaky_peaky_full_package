declare module 'react-native-keychain' {
  export interface Result {
    service: string;
    storage: string;
  }

  export interface UserCredentials {
    username: string;
    password: string;
    service?: string;
  }

  export interface Options {
    accessControl?: string;
    accessible?: string;
    authenticationPrompt?: {
      title: string;
      subtitle?: string;
      description?: string;
    };
    authenticationType?: string;
    service?: string;
  }

  export const ACCESS_CONTROL: {
    BIOMETRY_ANY: string;
    BIOMETRY_CURRENT_SET: string;
    DEVICE_PASSCODE: string;
    APPLICATION_PASSWORD: string;
  };

  export const ACCESSIBLE: {
    WHEN_UNLOCKED: string;
    AFTER_FIRST_UNLOCK: string;
    ALWAYS: string;
    WHEN_PASSCODE_SET_THIS_DEVICE_ONLY: string;
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: string;
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: string;
    ALWAYS_THIS_DEVICE_ONLY: string;
  };

  export const AUTHENTICATION_TYPE: {
    BIOMETRICS: string;
    DEVICE_PASSCODE_OR_BIOMETRICS: string;
  };

  export function setGenericPassword(
    username: string,
    password: string,
    options?: Options
  ): Promise<boolean>;

  export function getGenericPassword(
    options?: Options
  ): Promise<false | UserCredentials>;

  export function resetGenericPassword(options?: Options): Promise<boolean>;

  export function getSupportedBiometryType(): Promise<string | null>;
} 