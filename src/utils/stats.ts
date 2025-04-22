import Benchmark = require('benchmark');

/**
 * Statistical analysis of benchmark results
 */
export class StatisticalAnalysis {
  private results: number[] = [];

  /**
   * Add a benchmark result to the analysis
   * @param result The benchmark result in milliseconds
   */
  addResult(result: number): void {
    this.results.push(result);
  }

  /**
   * Clear all stored results
   */
  clearResults(): void {
    this.results = [];
  }

  /**
   * Calculate the mean of the results
   */
  private calculateMean(): number {
    if (this.results.length === 0) return 0;
    const sum = this.results.reduce((a, b) => a + b, 0);
    return sum / this.results.length;
  }

  /**
   * Calculate the standard deviation of the results
   */
  private calculateStandardDeviation(mean: number): number {
    if (this.results.length < 2) return 0;
    const squaredDifferences = this.results.map(x => Math.pow(x - mean, 2));
    const variance = squaredDifferences.reduce((a, b) => a + b, 0) / (this.results.length - 1);
    return Math.sqrt(variance);
  }

  /**
   * Calculate the 95% confidence interval
   */
  private calculateConfidenceInterval(mean: number, stdDev: number): [number, number] {
    if (this.results.length < 2) return [mean, mean];
    const tValue = 1.96; // For 95% confidence with large sample size
    const marginOfError = tValue * (stdDev / Math.sqrt(this.results.length));
    return [mean - marginOfError, mean + marginOfError];
  }

  /**
   * Analyze the results and return statistical metrics
   */
  analyze(): {
    mean: number;
    stdDev: number;
    confidenceInterval: [number, number];
    min: number;
    max: number;
  } {
    if (this.results.length === 0) {
      throw new Error('No results to analyze');
    }

    const mean = this.calculateMean();
    const stdDev = this.calculateStandardDeviation(mean);
    const confidenceInterval = this.calculateConfidenceInterval(mean, stdDev);
    const min = Math.min(...this.results);
    const max = Math.max(...this.results);

    return {
      mean,
      stdDev,
      confidenceInterval,
      min,
      max
    };
  }
} 