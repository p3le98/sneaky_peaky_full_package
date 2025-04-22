import { describe, it, expect, vi, beforeEach } from 'vitest';
import mockEnv from '../setup';

// Define metadata types
type MetadataType = 'EXIF_GPS' | 'EXIF_CAMERA' | 'EXIF_DATE' | 'IPTC' | 'XMP';

// Define analysis result type
interface AnalysisResult {
  metadata: Array<{
    type: MetadataType;
    value: string;
    privacyRisk: 'low' | 'medium' | 'high';
  }>;
  privacyRisk: 'low' | 'medium' | 'high';
  recommendations: string[];
  hasMetadata: boolean;
  metadataTypes: MetadataType[];
  metadataSize: number;
}

// Mock for sample file data with metadata
const mockImageWithMetadata = new Uint8Array([
  0xFF, 0xD8, 0xFF, 0xE1, 0x00, 0x42, 0x45, 0x78, 0x69, 0x66, // JPEG header with EXIF marker
  0x00, 0x00, 0x4D, 0x4D, 0x00, 0x2A, // TIFF header
  0x00, 0x00, 0x00, 0x08, // IFD offset
  0x00, 0x01, // Number of directory entries
  0x01, 0x0F, 0x00, 0x02, 0x00, 0x00, 0x00, 0x06, 0x00, 0x00, 0x00, 0x26, // Tag entry for Make
  0x00, 0x00, 0x00, 0x00, // Next IFD offset
  0x43, 0x61, 0x6E, 0x6F, 0x6E, 0x00, // "Canon" string
  // Dummy image data
  0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09
]);

const mockPdfWithMetadata = new Uint8Array([
  0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x35, 0x0A, // PDF header
  // Info dictionary with metadata
  0x31, 0x20, 0x30, 0x20, 0x6F, 0x62, 0x6A, 0x0A, 0x3C, 0x3C,
  0x2F, 0x41, 0x75, 0x74, 0x68, 0x6F, 0x72, 0x20, 0x28, 0x4A, 0x6F, 0x68, 0x6E, 0x20, 0x44, 0x6F, 0x65, 0x29,
  0x2F, 0x43, 0x72, 0x65, 0x61, 0x74, 0x6F, 0x72, 0x20, 0x28, 0x41, 0x63, 0x72, 0x6F, 0x62, 0x61, 0x74, 0x29,
  0x2F, 0x50, 0x72, 0x6F, 0x64, 0x75, 0x63, 0x65, 0x72, 0x20, 0x28, 0x41, 0x63, 0x72, 0x6F, 0x62, 0x61, 0x74, 0x20, 0x50, 0x44, 0x46, 0x29,
  0x2F, 0x43, 0x72, 0x65, 0x61, 0x74, 0x69, 0x6F, 0x6E, 0x44, 0x61, 0x74, 0x65, 0x20, 0x28, 0x44, 0x3A, 0x32, 0x30, 0x32, 0x33, 0x30, 0x31, 0x30, 0x31, 0x31, 0x30, 0x30, 0x30, 0x30, 0x30, 0x29,
  0x3E, 0x3E,
  0x0A, 0x65, 0x6E, 0x64, 0x6F, 0x62, 0x6A, 0x0A
]);

// Mock file reader API with proper type definitions
class MockFileReader extends EventTarget implements FileReader {
  static readonly EMPTY: 0 = 0;
  static readonly LOADING: 1 = 1;
  static readonly DONE: 2 = 2;
  
  readonly EMPTY: 0 = 0;
  readonly LOADING: 1 = 1;
  readonly DONE: 2 = 2;
  
  onload: ((this: FileReader, ev: ProgressEvent<FileReader>) => any) | null = null;
  onerror: ((this: FileReader, ev: ProgressEvent<FileReader>) => any) | null = null;
  onabort: ((this: FileReader, ev: ProgressEvent<FileReader>) => any) | null = null;
  onloadend: ((this: FileReader, ev: ProgressEvent<FileReader>) => any) | null = null;
  onloadstart: ((this: FileReader, ev: ProgressEvent<FileReader>) => any) | null = null;
  onprogress: ((this: FileReader, ev: ProgressEvent<FileReader>) => any) | null = null;
  
  error: DOMException | null = null;
  readyState: 0 | 1 | 2 = MockFileReader.EMPTY;
  result: string | ArrayBuffer | null = null;
  
  abort(): void {
    this.readyState = MockFileReader.DONE;
    this.result = null;
    if (this.onabort) {
      this.onabort(new ProgressEvent('abort') as any);
    }
  }
  
  readAsArrayBuffer(blob: Blob): void {
    this.readyState = MockFileReader.LOADING;
    if (blob.type.includes('image/jpeg')) {
      setTimeout(() => {
        this.readyState = MockFileReader.DONE;
        this.result = mockImageWithMetadata.buffer;
        if (this.onload) {
          this.onload(new ProgressEvent('load') as any);
        }
      }, 0);
    } else if (blob.type.includes('application/pdf')) {
      setTimeout(() => {
        this.readyState = MockFileReader.DONE;
        this.result = mockPdfWithMetadata.buffer;
        if (this.onload) {
          this.onload(new ProgressEvent('load') as any);
        }
      }, 0);
    } else {
      setTimeout(() => {
        this.readyState = MockFileReader.DONE;
        this.error = new DOMException('Unsupported file type');
        if (this.onerror) {
          this.onerror(new ProgressEvent('error') as any);
        }
      }, 0);
    }
  }
  
  readAsBinaryString(blob: Blob): void {
    throw new Error('Method not implemented.');
  }
  
  readAsDataURL(blob: Blob): void {
    throw new Error('Method not implemented.');
  }
  
  readAsText(blob: Blob, encoding?: string): void {
    throw new Error('Method not implemented.');
  }
}

global.FileReader = MockFileReader as any;

// Mock Blob with proper type definitions
class MockBlob implements Blob {
  type: string;
  size: number;
  data: Uint8Array;
  
  constructor(parts: BlobPart[], options: BlobPropertyBag = {}) {
    this.type = options.type || '';
    this.data = parts[0] instanceof Uint8Array ? parts[0] : new Uint8Array(0);
    this.size = this.data.length;
  }
  
  arrayBuffer(): Promise<ArrayBuffer> {
    return Promise.resolve(this.data.buffer);
  }
  
  slice(start?: number, end?: number, contentType?: string): Blob {
    return new MockBlob([this.data.slice(start, end)], { type: contentType || this.type });
  }
  
  stream(): ReadableStream<Uint8Array> {
    throw new Error('Method not implemented.');
  }
  
  text(): Promise<string> {
    throw new Error('Method not implemented.');
  }
  
  bytes(): Promise<Uint8Array> {
    return Promise.resolve(this.data);
  }
}

global.Blob = MockBlob as any;

// Mock File with proper type definitions
class MockFile extends MockBlob implements File {
  name: string;
  lastModified: number;
  webkitRelativePath: string;
  
  constructor(parts: BlobPart[], filename: string, options: FilePropertyBag = {}) {
    super(parts, options);
    this.name = filename;
    this.lastModified = options.lastModified || Date.now();
    this.webkitRelativePath = '';
  }
}

global.File = MockFile as any;

describe('Metadata Stripping Validation Tests', () => {
  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();
  });
  
  describe('Image Metadata Processing', () => {
    it('should detect and strip EXIF metadata from JPEG images', async () => {
      // Import the module
      const { MetadataStripper } = await import('../../src/security/metadata-stripper');
      
      // Create a test image with EXIF data
      const imageWithExif = new File(
        [mockImageWithMetadata], 
        'vacation.jpg', 
        { type: 'image/jpeg' }
      );
      
      // Create a stripper instance
      const stripper = new MetadataStripper();
      
      // Check if the file has metadata
      const hasMetadata = await stripper.checkForMetadata(imageWithExif);
      expect(hasMetadata).toBe(true);
      
      // Strip the metadata
      const cleanedImage = await stripper.stripMetadata(imageWithExif);
      
      // Verify the result is valid
      expect(cleanedImage).toBeInstanceOf(File);
      expect(cleanedImage.type).toBe('image/jpeg');
      
      // Verify metadata was stripped
      const hasRemainingMetadata = await stripper.checkForMetadata(cleanedImage);
      expect(hasRemainingMetadata).toBe(false);
    });
    
    it('should handle various types of image metadata', async () => {
      // Import the module
      const { MetadataStripper } = await import('../../src/security/metadata-stripper');
      
      // Create a stripper instance
      const stripper = new MetadataStripper();
      
      // Test with different types of metadata
      const metadataTypes: MetadataType[] = [
        'EXIF_GPS', 'EXIF_CAMERA', 'EXIF_DATE', 'IPTC', 'XMP'
      ];
      
      for (const metadataType of metadataTypes) {
        // Mock that the image has this specific type of metadata
        const mockDetectSpecificMetadata = vi.fn().mockResolvedValue(true);
        stripper.detectSpecificMetadata = mockDetectSpecificMetadata;
        
        // Create a test image
        const testImage = new File(
          [mockImageWithMetadata], 
          'test.jpg', 
          { type: 'image/jpeg' }
        );
        
        // Strip metadata
        await stripper.stripMetadata(testImage, { types: [metadataType] });
        
        // Verify the specific metadata type was checked
        expect(mockDetectSpecificMetadata).toHaveBeenCalledWith(
          expect.anything(), 
          metadataType
        );
      }
    });
  });
  
  describe('Document Metadata Processing', () => {
    it('should strip metadata from PDF documents', async () => {
      // Import the module
      const { MetadataStripper } = await import('../../src/security/metadata-stripper');
      
      // Create a test PDF with metadata
      const pdfWithMetadata = new File(
        [mockPdfWithMetadata], 
        'report.pdf', 
        { type: 'application/pdf' }
      );
      
      // Create a stripper instance
      const stripper = new MetadataStripper();
      
      // Strip the metadata
      const cleanedPdf = await stripper.stripMetadata(pdfWithMetadata);
      
      // Verify the result
      expect(cleanedPdf).toBeInstanceOf(File);
      expect(cleanedPdf.type).toBe('application/pdf');
      
      // Check for specific document properties
      const pdfInfo = await stripper.extractDocumentProperties(cleanedPdf);
      expect(pdfInfo.author).toBeUndefined();
      expect(pdfInfo.creator).toBeUndefined();
      expect(pdfInfo.producer).toBeUndefined();
      expect(pdfInfo.creationDate).toBeUndefined();
    });
  });
  
  describe('Metadata Analysis', () => {
    it('should identify and report all types of metadata found in a file', async () => {
      // Import the module
      const { MetadataStripper, MetadataAnalyzer } = await import('../../src/security/metadata-stripper');
      
      // Create an analyzer instance
      const analyzer = new MetadataAnalyzer();
      
      // Create a test file with various metadata
      const fileWithMetadata = new File(
        [mockImageWithMetadata], 
        'test.jpg', 
        { type: 'image/jpeg' }
      );
      
      // Analyze the file
      const analysis = await analyzer.analyzeFile(fileWithMetadata) as AnalysisResult;
      
      // Verify the analysis results
      expect(analysis.hasMetadata).toBe(true);
      expect(analysis.metadataTypes).toContain('EXIF_CAMERA');
      expect(analysis.metadataSize).toBeGreaterThan(0);
    });
    
    it('should provide detailed metadata information', async () => {
      // Import the module
      const { MetadataAnalyzer } = await import('../../src/security/metadata-stripper');
      
      // Create an analyzer instance
      const analyzer = new MetadataAnalyzer();
      
      // Create a test file
      const testFile = new File(
        [mockImageWithMetadata], 
        'test.jpg', 
        { type: 'image/jpeg' }
      );
      
      // Get detailed metadata information
      const details = await (analyzer as any).getMetadataDetails(testFile);
      
      // Verify the details
      expect(details).toHaveProperty('EXIF');
      expect(details.EXIF).toHaveProperty('Make');
      expect(details.EXIF.Make).toBe('Canon');
    });
  });
  
  describe('Error Handling', () => {
    it('should handle unsupported file types gracefully', async () => {
      // Import the module
      const { MetadataStripper } = await import('../../src/security/metadata-stripper');
      
      // Create a stripper instance
      const stripper = new MetadataStripper();
      
      // Create an unsupported file type
      const unsupportedFile = new File(
        [new Uint8Array(10)], 
        'test.xyz', 
        { type: 'application/xyz' }
      );
      
      // Try to strip metadata
      await expect(stripper.stripMetadata(unsupportedFile))
        .rejects
        .toThrow('Unsupported file type');
    });
    
    it('should handle corrupted files gracefully', async () => {
      // Import the module
      const { MetadataStripper } = await import('../../src/security/metadata-stripper');
      
      // Create a stripper instance
      const stripper = new MetadataStripper();
      
      // Create a corrupted file
      const corruptedFile = new File(
        [new Uint8Array(10).fill(0)], // All zeros is not a valid file format
        'corrupted.jpg', 
        { type: 'image/jpeg' }
      );
      
      // Try to strip metadata
      await expect(stripper.stripMetadata(corruptedFile))
        .rejects
        .toThrow('Invalid file format');
    });
  });
}); 