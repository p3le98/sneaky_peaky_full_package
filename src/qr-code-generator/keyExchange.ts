import { QRCodeGenerator } from './index';
import { ARDetector } from './arDetector';
import { ReedSolomon } from './reedSolomon';

/**
 * Enhanced Key Exchange Module
 * Supports animated QR codes and AR marker-based key exchange
 */
export class KeyExchange {
  private qrGenerator: QRCodeGenerator;
  private arDetector: ARDetector;
  private errorCorrection: ReedSolomon;
  private animationFrame: number | null = null;
  private currentFrame = 0;

  constructor() {
    this.qrGenerator = new QRCodeGenerator();
    this.arDetector = new ARDetector({ dictionary: 'ARUCO_MIP_36h12' });
    this.errorCorrection = new ReedSolomon();
  }

  /**
   * Generates an animated QR code sequence for key exchange
   * @param payload The key data to encode
   * @param frames Number of frames in the animation
   * @param frameDuration Duration of each frame in ms
   */
  async generateAnimatedQR(
    payload: Uint8Array,
    frames: number = 4,
    frameDuration: number = 200
  ): Promise<string[]> {
    const chunkSize = Math.ceil(payload.length / frames);
    const qrCodes: string[] = [];

    for (let i = 0; i < frames; i++) {
      const chunk = payload.slice(i * chunkSize, (i + 1) * chunkSize);
      const encodedChunk = this.errorCorrection.encode(chunk);
      const qrCode = await this.qrGenerator.generateQRCode(encodedChunk.toString());
      qrCodes.push(qrCode);
    }

    return qrCodes;
  }

  /**
   * Starts displaying animated QR codes
   * @param container HTML element to render QR codes
   * @param qrCodes Array of QR code SVGs
   * @param frameDuration Duration of each frame in ms
   */
  startAnimation(
    container: HTMLElement,
    qrCodes: string[],
    frameDuration: number = 200
  ): void {
    const animate = () => {
      container.innerHTML = qrCodes[this.currentFrame];
      this.currentFrame = (this.currentFrame + 1) % qrCodes.length;
      this.animationFrame = window.requestAnimationFrame(animate);
    };

    this.animationFrame = window.requestAnimationFrame(animate);
  }

  /**
   * Stops the QR code animation
   */
  stopAnimation(): void {
    if (this.animationFrame !== null) {
      window.cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }
  }

  /**
   * Detects and decodes AR markers from camera feed
   * @param cameraFeed HTML video element with camera feed
   * @returns Decoded key data
   */
  async detectARKey(cameraFeed: HTMLVideoElement): Promise<Uint8Array> {
    const markers = await this.arDetector.detect(cameraFeed);
    if (markers.length === 0) {
      throw new Error('No AR markers detected');
    }

    const decodedData = this.errorCorrection.decode(
      new TextEncoder().encode(markers[0].payload)
    );
    return decodedData;
  }

  /**
   * Optimizes camera settings for low-light conditions
   * @param cameraFeed HTML video element with camera feed
   */
  async optimizeForLowLight(cameraFeed: HTMLVideoElement): Promise<void> {
    const stream = cameraFeed.srcObject as MediaStream;
    const track = stream.getVideoTracks()[0];
    const capabilities = track.getCapabilities();
    const settings = track.getSettings();

    if (capabilities.exposureMode?.includes('continuous')) {
      await track.applyConstraints({
        advanced: [
          { exposureMode: 'continuous' },
          { exposureCompensation: 1.0 },
          { iso: Math.min(settings.iso || 100, capabilities.iso?.max || 100) }
        ]
      });
    }
  }
} 