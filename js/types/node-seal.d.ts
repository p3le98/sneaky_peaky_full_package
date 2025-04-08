declare module 'node-seal/dist/node-seal.js' {
  export interface SEAL {
    SchemeType: {
      CKKS: number;
    };
    SecurityLevel: {
      TC128: number;
    };
    EncryptionParameters: (schemeType: number) => {
      setPolyModulusDegree: (degree: number) => void;
      setCoeffModulus: (coeffs: any) => void;
    };
    CoeffModulus: {
      Create: (degree: number, coeffs: Int32Array) => any;
    };
    Context: (
      parms: any,
      expandModChain: boolean,
      securityLevel: number
    ) => {
      parametersSet: () => boolean;
      delete: () => void;
    };
    KeyGenerator: (context: any) => {
      createPublicKey: () => any;
      secretKey: () => any;
    };
    Encryptor: (context: any, publicKey: any) => {
      encrypt: (plaintext: Float64Array) => any;
    };
    Evaluator: (context: any) => any;
  }

  const SEAL: () => Promise<SEAL>;
  export default SEAL;
} 