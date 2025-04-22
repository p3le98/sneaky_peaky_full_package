export class StorageManager {
  private storage: Map<string, any>;

  constructor() {
    this.storage = new Map();
  }

  async set(key: string, value: any): Promise<boolean> {
    if (!key || typeof key !== 'string') {
      return false;
    }

    if (key.length > 100) {
      return false;
    }

    if (value === undefined) {
      return false;
    }

    try {
      const jsonStr = JSON.stringify(value);
      if (jsonStr.length > 1000000) {
        return false;
      }
      this.storage.set(key, value);
      return true;
    } catch (e) {
      return false;
    }
  }

  async get(key: string): Promise<any> {
    return this.storage.get(key);
  }

  async remove(key: string): Promise<boolean> {
    return this.storage.delete(key);
  }

  async clear(): Promise<void> {
    this.storage.clear();
  }
} 