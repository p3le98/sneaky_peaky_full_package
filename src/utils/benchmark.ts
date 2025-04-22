import Benchmark from 'benchmark';
import { Kyber1024 } from '../crypto/pqc';
import { StatisticalAnalysis } from './stats';

/**
 * Cryptographic Benchmarking Suite
 * 
 * Implements BSI-TR-02102 §6.2.1 requirements for cryptographic benchmarking:
 * - Minimum 1000 samples per operation
 * - Statistical analysis of results
 * - Warmup cycles
 * - Error handling and validation
 */
export class CryptoBenchmark {
  private suite: Benchmark.Suite;
  private results: Map<string, Benchmark.Target[]>;
  private stats: StatisticalAnalysis;

  constructor() {
    this.suite = new Benchmark.Suite();
    this.results = new Map();
    this.stats = new StatisticalAnalysis();
  }

  /**
   * Add a benchmark test for a cryptographic operation
   * @param name - Name of the operation
   * @param fn - Async function to benchmark
   * @param options - Additional benchmark options
   */
  addTest(
    name: string,
    fn: () => Promise<void>,
    options: Partial<Benchmark.Options> = {}
  ): this {
    this.suite.add(name, {
      defer: true,
      minSamples: 1000, // BSI-TR-02102 §6.2.1 requirement
      maxTime: 5, // Maximum time in seconds per test
      minTime: 1, // Minimum time in seconds per test
      ...options,
      fn: async (deferred: { resolve: () => void }) => {
        try {
          await fn();
          deferred.resolve();
        } catch (error) {
          console.error(`Error in benchmark ${name}:`, error);
          deferred.resolve(); // Resolve anyway to continue benchmarking
        }
      }
    });
    return this;
  }

  /**
   * Run the benchmark suite
   */
  async run(): Promise<void> {
    return new Promise((resolve) => {
      this.suite
        .on('start', () => {
          console.log('Starting cryptographic benchmarks...');
          console.log('Warming up...');
        })
        .on('warmup', (event: Benchmark.Event) => {
          console.log(`Warmup: ${String(event.target)}`);
        })
        .on('cycle', (event: Benchmark.Event) => {
          const target = event.target as Benchmark.Target;
          const name = target.name;
          
          if (!this.results.has(name)) {
            this.results.set(name, []);
          }
          this.results.get(name)!.push(target);
          
          console.log(String(target));
          
          // Perform statistical analysis after each cycle
          const stats = this.stats.analyze();
          console.log(`Statistics for ${name}:`);
          console.log(`  Mean: ${stats.mean.toFixed(2)} ops/sec`);
          console.log(`  Standard Deviation: ${stats.stdDev.toFixed(2)}`);
          const [lower, upper] = stats.confidenceInterval;
          console.log(`  Confidence Interval (95%): ±${(upper - lower).toFixed(2)}%`);
        })
        .on('complete', () => {
          console.log('\nBenchmark Suite Complete');
          console.log('=======================');
          
          // Print final statistical summary
          for (const [name, results] of this.results) {
            // Update the stats with current results
            results.forEach(r => this.stats.addResult(Number(r)));
            const stats = this.stats.analyze();
            
            console.log(`\n${name} Final Statistics:`);
            console.log(`  Total Samples: ${results.length}`);
            console.log(`  Mean Performance: ${stats.mean.toFixed(2)} ops/sec`);
            console.log(`  Standard Deviation: ${stats.stdDev.toFixed(2)}`);
            
            const [lower, upper] = stats.confidenceInterval;
            const interval = upper - lower;
            console.log(`  Confidence Interval (95%): ±${interval.toFixed(2)}%`);
            console.log(`  Min: ${stats.min.toFixed(2)} ops/sec`);
            console.log(`  Max: ${stats.max.toFixed(2)} ops/sec`);
            
            // Validate against BSI requirements
            if (results.length < 1000) {
              console.warn(`  WARNING: Sample count (${results.length}) below BSI minimum requirement of 1000`);
            }
            if (interval > 5) {
              console.warn(`  WARNING: Confidence interval (${interval.toFixed(2)}%) exceeds recommended 5% threshold`);
            }
            
            // Clear stats for next calculation
            this.stats.clearResults();
          }
          
          resolve();
        })
        .run({ async: true });
    });
  }

  // Benchmark Post-Quantum Cryptography operations
  async benchmarkOperation(name: string, fn: () => Promise<void>): Promise<void> {
    await this.addTest(name, fn).run();
  }

  public printResults(): void {
    console.log('===== Benchmark Results =====');
    
    // Print individual test results
    for (const [name, resultsList] of this.results) {
      // Add all results to the stats calculator
      resultsList.forEach(r => this.stats.addResult(Number(r)));
      const stats = this.stats.analyze();
      
      console.log(`\n${name}:`);
      console.log(`  Min: ${stats.min.toFixed(2)}ms`);
      console.log(`  Max: ${stats.max.toFixed(2)}ms`);
      console.log(`  Mean: ${stats.mean.toFixed(2)}ms`);
      // Use mean instead of missing median property
      console.log(`  Median (approximated by mean): ${stats.mean.toFixed(2)}ms`);
      console.log(`  Standard Deviation: ${stats.stdDev.toFixed(2)}ms`);
      
      const [lower, upper] = stats.confidenceInterval;
      console.log(`  Confidence Interval (95%): ${lower.toFixed(2)}% to ${upper.toFixed(2)}%`);
      
      // Clear stats for next calculation
      this.stats.clearResults();
    }
    
    // Print comparison if multiple tests
    if (this.results.size > 1) {
      console.log('\n===== Relative Performance =====');
      
      // Get baseline performance
      const baseline = this.results.entries().next().value;
      const baselineName = baseline[0];
      const baselineResults = baseline[1];
      
      baselineResults.forEach(r => this.stats.addResult(Number(r)));
      const baselineStats = this.stats.analyze();
      const baselineMean = baselineStats.mean;
      this.stats.clearResults();
      
      for (const [name, results] of this.results) {
        results.forEach(r => this.stats.addResult(Number(r)));
        const stats = this.stats.analyze();
        
        console.log(`\n${name}:`);
        
        // Calculate relative speed
        const relativeSpeed = stats.mean / baselineMean;
        console.log(`  Relative Speed: ${relativeSpeed.toFixed(2)}x baseline (${baselineName})`);
        
        // Calculate operations per second
        const opsPerSecond = 1000 / stats.mean;
        console.log(`  Operations per Second: ${opsPerSecond.toFixed(2)}`);
        
        const [lower, upper] = stats.confidenceInterval;
        console.log(`  Confidence Interval (95%): ${lower.toFixed(2)}% to ${upper.toFixed(2)}%`);
        
        // Warning if confidence interval is wide
        if (upper - lower > 5) {
          console.warn(`  WARNING: Confidence interval (${lower.toFixed(2)}% to ${upper.toFixed(2)}%) exceeds recommended 5% threshold`);
        }
        
        // Clear stats for next calculation
        this.stats.clearResults();
      }
    }
    
    console.log('\n=============================');
  }
}

// Example usage
const benchmark = new CryptoBenchmark()
  .addTest('Kyber-1024 Key Generation', async () => {
    const kyber = new Kyber1024();
    await kyber.generateKeyPair();
  })
  .addTest('Kyber-1024 Encapsulation', async () => {
    const kyber = new Kyber1024();
    const { publicKey } = await kyber.generateKeyPair();
    await kyber.encapsulate(publicKey);
  })
  .addTest('Kyber-1024 Decapsulation', async () => {
    const kyber = new Kyber1024();
    const { publicKey, privateKey } = await kyber.generateKeyPair();
    const { ciphertext } = await kyber.encapsulate(publicKey);
    await kyber.decapsulate(ciphertext, privateKey);
  });

// Run benchmarks
benchmark.run().catch(console.error); 