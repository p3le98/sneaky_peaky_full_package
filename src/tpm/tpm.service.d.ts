export declare class TpmService {
    private readonly hashAlgorithm;
    measure(operation: any): Promise<string>;
    verifyMeasurement(measurement: string, expectedValue: string): Promise<boolean>;
} 