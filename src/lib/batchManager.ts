import { v4 as uuidv4 } from 'uuid';

const BATCH_STORAGE_KEY = 'inventory_batches';
const MAX_BATCHES = 3;

export interface BatchInfo {
  id: string;
  hash: string;
  type: 'pending' | 'unsorted' | 'sorted';
  createdAt: string;
}

// Generate a new batch ID and hash it
export function createBatch(type: 'pending' | 'unsorted' | 'sorted'): { id: string; hash: string } {
  const id = uuidv4();
  const hash = btoa(id); // Simple base64 encoding for the hash
  return { id, hash };
}

// Get all stored batches
export function getBatches(): BatchInfo[] {
  const stored = localStorage.getItem(BATCH_STORAGE_KEY);
  if (!stored) return [];
  return JSON.parse(stored);
}

// Store a new batch
export function storeBatch(batch: BatchInfo): boolean {
  const batches = getBatches();
  
  if (batches.length >= MAX_BATCHES) {
    return false; // Max batches reached
  }
  
  batches.push(batch);
  localStorage.setItem(BATCH_STORAGE_KEY, JSON.stringify(batches));
  return true;
}

// Get batch by type
export function getBatchByType(type: 'pending' | 'unsorted' | 'sorted'): BatchInfo | null {
  const batches = getBatches();
  return batches.find(b => b.type === type) || null;
}

// Update batch type (e.g., pending -> unsorted)
export function updateBatchType(oldHash: string, newType: 'pending' | 'unsorted' | 'sorted'): boolean {
  const batches = getBatches();
  const index = batches.findIndex(b => b.hash === oldHash);
  
  if (index === -1) return false;
  
  batches[index].type = newType;
  localStorage.setItem(BATCH_STORAGE_KEY, JSON.stringify(batches));
  return true;
}

// Remove a batch
export function removeBatch(hash: string): boolean {
  const batches = getBatches();
  const filtered = batches.filter(b => b.hash !== hash);
  localStorage.setItem(BATCH_STORAGE_KEY, JSON.stringify(filtered));
  return true;
}

// Get or create pending batch
export function getOrCreatePendingBatch(): { id: string; hash: string } {
  const existing = getBatchByType('pending');
  if (existing) {
    return { id: atob(existing.hash), hash: existing.hash };
  }
  
  const { id, hash } = createBatch('pending');
  storeBatch({ id, hash, type: 'pending', createdAt: new Date().toISOString() });
  return { id, hash };
}

// Get or create unsorted batch
export function getOrCreateUnsortedBatch(): { id: string; hash: string } {
  const existing = getBatchByType('unsorted');
  if (existing) {
    return { id: atob(existing.hash), hash: existing.hash };
  }
  
  const { id, hash } = createBatch('unsorted');
  storeBatch({ id, hash, type: 'unsorted', createdAt: new Date().toISOString() });
  return { id, hash };
}

// Check if user has max batches
export function hasMaxBatches(): boolean {
  return getBatches().length >= MAX_BATCHES;
}

// Check if unsorted batch has items
export function hasUnsortedItems(): boolean {
  return getBatchByType('unsorted') !== null;
}