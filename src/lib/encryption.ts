/**
 * Client-side encryption utilities using Web Crypto API (AES-256-GCM)
 * Encryption key is derived from user password and stored in sessionStorage
 */

const ALGORITHM = 'AES-GCM';
const KEY_LENGTH = 256;
const IV_LENGTH = 12; // 96 bits for GCM

/**
 * Generate a cryptographic key from a password
 */
export async function deriveKeyFromPassword(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const passwordBuffer = encoder.encode(password);

  // Import password as key material
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    passwordBuffer,
    { name: 'PBKDF2' },
    false,
    ['deriveBits', 'deriveKey']
  );

  // Derive key using PBKDF2
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: ALGORITHM, length: KEY_LENGTH },
    true,
    ['encrypt', 'decrypt']
  );
}

/**
 * Generate a random salt for key derivation
 */
export function generateSalt(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(16));
}

/**
 * Generate a random initialization vector
 */
export function generateIV(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(IV_LENGTH));
}

/**
 * Encrypt data using AES-256-GCM with double encryption (session key + password-based key)
 */
export async function encryptData(
  data: string,
  key: CryptoKey,
  passwordKey?: CryptoKey
): Promise<{ encrypted: string; iv: string; passwordIv?: string }> {
  const encoder = new TextEncoder();
  let dataBuffer = encoder.encode(data);
  const iv = generateIV();

  // First layer: encrypt with session key
  const firstEncryption = await crypto.subtle.encrypt(
    {
      name: ALGORITHM,
      iv: iv.buffer as ArrayBuffer
    },
    key,
    dataBuffer
  );

  // Second layer: if password key provided, encrypt again
  let finalEncrypted = firstEncryption;
  let passwordIv: Uint8Array | undefined;

  if (passwordKey) {
    passwordIv = generateIV();
    finalEncrypted = await crypto.subtle.encrypt(
      {
        name: ALGORITHM,
        iv: passwordIv.buffer as ArrayBuffer
      },
      passwordKey,
      firstEncryption
    );
  }

  return {
    encrypted: arrayBufferToBase64(finalEncrypted),
    iv: arrayBufferToBase64(iv),
    passwordIv: passwordIv ? arrayBufferToBase64(passwordIv) : undefined
  };
}

/**
 * Decrypt data using AES-256-GCM with double decryption (password-based key + session key)
 */
export async function decryptData(
  encryptedData: string,
  iv: string,
  key: CryptoKey,
  passwordKey?: CryptoKey,
  passwordIv?: string
): Promise<string> {
  let encryptedBuffer = base64ToArrayBuffer(encryptedData);

  // First layer: if password key provided, decrypt with it first
  if (passwordKey && passwordIv) {
    const passwordIvBuffer = base64ToArrayBuffer(passwordIv);
    encryptedBuffer = await crypto.subtle.decrypt(
      {
        name: ALGORITHM,
        iv: passwordIvBuffer
      },
      passwordKey,
      encryptedBuffer
    );
  }

  // Second layer: decrypt with session key
  const ivBuffer = base64ToArrayBuffer(iv);
  const decryptedBuffer = await crypto.subtle.decrypt(
    {
      name: ALGORITHM,
      iv: ivBuffer
    },
    key,
    encryptedBuffer
  );

  const decoder = new TextDecoder();
  return decoder.decode(decryptedBuffer);
}

/**
 * Convert ArrayBuffer to Base64 string
 */
function arrayBufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Convert Base64 string to ArrayBuffer
 */
function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Store encryption key in sessionStorage (cleared on browser close)
 */
export function storeEncryptionKey(keyData: JsonWebKey, userId: string): void {
  sessionStorage.setItem(`encryption_key_${userId}`, JSON.stringify(keyData));
}

/**
 * Retrieve encryption key from sessionStorage
 */
export async function retrieveEncryptionKey(userId: string): Promise<CryptoKey | null> {
  const keyDataStr = sessionStorage.getItem(`encryption_key_${userId}`);
  if (!keyDataStr) return null;

  const keyData: JsonWebKey = JSON.parse(keyDataStr);
  return crypto.subtle.importKey(
    'jwk',
    keyData,
    { name: ALGORITHM, length: KEY_LENGTH },
    true,
    ['encrypt', 'decrypt']
  );
}

/**
 * Clear encryption key from sessionStorage
 */
export function clearEncryptionKey(userId: string): void {
  sessionStorage.removeItem(`encryption_key_${userId}`);
  sessionStorage.removeItem(`password_key_${userId}`);
}

/**
 * Store password-based encryption key in sessionStorage
 */
export function storePasswordKey(keyData: JsonWebKey, userId: string): void {
  sessionStorage.setItem(`password_key_${userId}`, JSON.stringify(keyData));
}

/**
 * Retrieve password-based encryption key from sessionStorage
 */
export async function retrievePasswordKey(userId: string): Promise<CryptoKey | null> {
  const keyDataStr = sessionStorage.getItem(`password_key_${userId}`);
  if (!keyDataStr) return null;

  const keyData: JsonWebKey = JSON.parse(keyDataStr);
  return crypto.subtle.importKey(
    'jwk',
    keyData,
    { name: ALGORITHM, length: KEY_LENGTH },
    true,
    ['encrypt', 'decrypt']
  );
}

/**
 * Hash a string using SHA-256 (for IP hashing)
 */
export async function hashString(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
  return arrayBufferToBase64(hashBuffer);
}
