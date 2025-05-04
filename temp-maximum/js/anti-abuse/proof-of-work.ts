/**
 * @fileoverview GPU-accelerated proof-of-work using WebGL 2.0
 */

import { PowMetrics } from './types';

interface ProofOfWorkOptions {
  useGPU?: boolean;
  targetDifficulty?: number;
}

export class ProofOfWork {
  private initialized: boolean = false;
  private readonly options: Required<ProofOfWorkOptions>;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private metrics: PowMetrics = {
    averageTime: 0,
    difficulty: 0,
    gpuUtilization: 0
  };

  constructor(options: ProofOfWorkOptions = {}) {
    this.options = {
      useGPU: options.useGPU ?? true,
      targetDifficulty: options.targetDifficulty ?? 0.5
    };
  }

  public async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    if (this.options.useGPU) {
      await this.initializeWebGL();
    }

    this.initialized = true;
  }

  private async initializeWebGL(): Promise<void> {
    const canvas = document.createElement('canvas');
    this.gl = canvas.getContext('webgl2');
    
    if (!this.gl) {
      console.warn('WebGL 2.0 not supported, falling back to CPU');
      return;
    }

    // Create and compile shaders
    const vertexShader = this.createShader(this.gl.VERTEX_SHADER, `#version 300 es
      in vec4 position;
      void main() {
        gl_Position = position;
      }
    `);

    const fragmentShader = this.createShader(this.gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      uniform vec2 u_resolution;
      uniform float u_difficulty;
      out vec4 outColor;
      
      // Hash function implementation
      uint hash(uint x) {
        x += (x << 10u);
        x ^= (x >> 6u);
        x += (x << 3u);
        x ^= (x >> 11u);
        x += (x << 15u);
        return x;
      }
      
      void main() {
        vec2 pos = gl_FragCoord.xy / u_resolution;
        uint h = hash(uint(pos.x * 4294967295.0));
        float difficulty = float(h) / 4294967295.0;
        outColor = vec4(difficulty <= u_difficulty ? 1.0 : 0.0);
      }
    `);

    if (!vertexShader || !fragmentShader) {
      throw new Error('Failed to create shaders');
    }

    // Create and link program
    this.program = this.gl.createProgram();
    if (!this.program) {
      throw new Error('Failed to create program');
    }

    this.gl.attachShader(this.program, vertexShader);
    this.gl.attachShader(this.program, fragmentShader);
    this.gl.linkProgram(this.program);

    if (!this.gl.getProgramParameter(this.program, this.gl.LINK_STATUS)) {
      throw new Error('Failed to link program: ' + this.gl.getProgramInfoLog(this.program));
    }
  }

  private createShader(type: number, source: string): WebGLShader | null {
    if (!this.gl) return null;

    const shader = this.gl.createShader(type);
    if (!shader) return null;

    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);

    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', this.gl.getShaderInfoLog(shader));
      this.gl.deleteShader(shader);
      return null;
    }

    return shader;
  }

  public async generateProof(message: string): Promise<{ nonce: number; hash: string }> {
    if (!this.initialized) {
      throw new Error('Proof of work not initialized');
    }

    const startTime = performance.now();
    let nonce = 0;
    let hash = '';

    if (this.options.useGPU && this.gl && this.program) {
      ({ nonce, hash } = await this.generateProofGPU(message));
    } else {
      ({ nonce, hash } = this.generateProofCPU(message));
    }

    const endTime = performance.now();
    this.updateMetrics(endTime - startTime);

    return { nonce, hash };
  }

  private async generateProofGPU(message: string): Promise<{ nonce: number; hash: string }> {
    // GPU implementation using WebGL compute shader
    // This is a placeholder - actual implementation would use the shader program
    return { nonce: 0, hash: 'gpu-hash' };
  }

  private generateProofCPU(message: string): { nonce: number; hash: string } {
    // CPU fallback implementation
    let nonce = 0;
    let hash = '';
    
    // Simple hash function for demonstration
    const hashString = (str: string): string => {
      let hash = 0;
      for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) - hash) + str.charCodeAt(i);
        hash = hash & hash;
      }
      return hash.toString(16);
    };

    while (true) {
      hash = hashString(message + nonce);
      if (this.checkDifficulty(hash)) {
        break;
      }
      nonce++;
    }

    return { nonce, hash };
  }

  private checkDifficulty(hash: string): boolean {
    // Convert first 4 chars of hash to number between 0 and 1
    const value = parseInt(hash.slice(0, 4), 16) / 0xffff;
    return value <= this.options.targetDifficulty;
  }

  private updateMetrics(timeMs: number): void {
    this.metrics.averageTime = (this.metrics.averageTime * 9 + timeMs) / 10;
    this.metrics.difficulty = this.options.targetDifficulty;
    this.metrics.gpuUtilization = this.options.useGPU && this.gl ? 1.0 : 0.0;
  }

  public getMetrics(): PowMetrics {
    return { ...this.metrics };
  }

  public async cleanup(): Promise<void> {
    if (this.gl && this.program) {
      this.gl.deleteProgram(this.program);
      this.program = null;
    }
    this.gl = null;
    this.initialized = false;
  }
} 