// Obfuscate user_id based on created_at and updated_at timestamps
export function obfuscateUserId(userId: string, createdAt: string, updatedAt: string): string {
  const createdTime = new Date(createdAt).getTime();
  const updatedTime = new Date(updatedAt).getTime();
  
  // XOR the timestamp values with parts of the userId
  const seed = createdTime ^ updatedTime;
  
  // Create a simple hash-like obfuscation
  let obfuscated = '';
  for (let i = 0; i < userId.length; i++) {
    const char = userId.charCodeAt(i);
    const offset = (seed >> (i % 16)) & 0xFF;
    obfuscated += String.fromCharCode(char ^ offset);
  }
  
  // Base64 encode to make it URL-safe
  return btoa(obfuscated);
}

export function deobfuscateUserId(obfuscated: string, createdAt: string, updatedAt: string): string {
  const createdTime = new Date(createdAt).getTime();
  const updatedTime = new Date(updatedAt).getTime();
  const seed = createdTime ^ updatedTime;
  
  // Decode from base64
  const decoded = atob(obfuscated);
  
  // Reverse the obfuscation
  let userId = '';
  for (let i = 0; i < decoded.length; i++) {
    const char = decoded.charCodeAt(i);
    const offset = (seed >> (i % 16)) & 0xFF;
    userId += String.fromCharCode(char ^ offset);
  }
  
  return userId;
}
