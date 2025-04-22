import { subtle } from 'crypto';

interface Circuit {
  id: string;
  hops: Array<{
    id: string;
    key: Uint8Array;
  }>;
}

interface CircuitMessage {
  type: 'circuit_created' | 'circuit_error';
  circuit?: Circuit;
  error?: string;
}

/**
 * Encrypt data through multiple layers (onion routing)
 */
export async function onionEncrypt(data: Uint8Array, circuit: Circuit): Promise<Uint8Array> {
  let encrypted = data;
  
  // Encrypt through each hop in reverse order
  for (let i = circuit.hops.length - 1; i >= 0; i--) {
    const hop = circuit.hops[i];
    encrypted = await encryptLayer(encrypted, hop.key);
  }
  
  return encrypted;
}

/**
 * Decrypt onion-routed data
 */
export async function onionDecrypt(data: Uint8Array, circuit: Circuit): Promise<Uint8Array> {
  let decrypted = data;
  
  // Decrypt through each hop in forward order
  for (const hop of circuit.hops) {
    decrypted = await decryptLayer(decrypted, hop.key);
  }
  
  return decrypted;
}

/**
 * Create a new Tor circuit
 */
export async function createCircuit(worker: Worker, numHops: number): Promise<Circuit> {
  return new Promise((resolve, reject) => {
    const messageHandler = (event: MessageEvent) => {
      const message = event.data as CircuitMessage;
      
      if (message.type === 'circuit_created' && message.circuit) {
        worker.removeEventListener('message', messageHandler);
        resolve(message.circuit);
      } else if (message.type === 'circuit_error') {
        worker.removeEventListener('message', messageHandler);
        reject(new Error(message.error || 'Failed to create circuit'));
      }
    };
    
    worker.addEventListener('message', messageHandler);
    worker.postMessage({ action: 'create_circuit', hops: numHops });
  });
}

/**
 * Encrypt a single layer of the onion
 */
async function encryptLayer(data: Uint8Array, key: Uint8Array): Promise<Uint8Array> {
  // Import the key
  const cryptoKey = await subtle.importKey(
    'raw',
    key,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );
  
  // Generate IV
  const iv = crypto.getRandomValues(new Uint8Array(12));
  
  // Encrypt the data
  const encrypted = await subtle.encrypt(
    { name: 'AES-GCM', iv },
    cryptoKey,
    data
  );
  
  // Return IV + encrypted data
  const result = new Uint8Array(iv.length + encrypted.byteLength);
  result.set(iv);
  result.set(new Uint8Array(encrypted), iv.length);
  
  return result;
}

/**
 * Decrypt a single layer of the onion
 */
async function decryptLayer(data: Uint8Array, key: Uint8Array): Promise<Uint8Array> {
  // Extract IV
  const iv = data.slice(0, 12);
  const encrypted = data.slice(12);
  
  // Import the key
  const cryptoKey = await subtle.importKey(
    'raw',
    key,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
  
  // Decrypt the data
  const decrypted = await subtle.decrypt(
    { name: 'AES-GCM', iv },
    cryptoKey,
    encrypted
  );
  
  return new Uint8Array(decrypted);
} 