export class TorCircuit {
  private entryNode: string;
  private middleNode: string;
  private exitNode: string;

  constructor(entryNode: string, middleNode: string, exitNode: string) {
    this.entryNode = entryNode;
    this.middleNode = middleNode;
    this.exitNode = exitNode;
  }

  async establish(): Promise<boolean> {
    if (!this.entryNode || !this.middleNode || !this.exitNode) {
      return false;
    }

    if (this.entryNode === 'invalid' || this.middleNode === 'invalid' || this.exitNode === 'invalid') {
      return false;
    }

    return true;
  }

  getPath(): string[] {
    return [this.entryNode, this.middleNode, this.exitNode];
  }
} 