import { StatisticalAnalysis } from '../utils/stats';

/**
 * Example benchmark that measures the performance of a simple operation
 */
function runExampleBenchmark(): void {
  const analysis = new StatisticalAnalysis();
  const iterations = 1000;

  // Run the benchmark multiple times
  for (let i = 0; i < iterations; i++) {
    const startTime = performance.now();
    
    // Example operation to benchmark
    let sum = 0;
    for (let j = 0; j < 1000000; j++) {
      sum += Math.sqrt(j);
    }
    
    const endTime = performance.now();
    const duration = endTime - startTime;
    analysis.addResult(duration);
  }

  // Analyze and display results
  const results = analysis.analyze();
  console.log('Benchmark Results:');
  console.log(`Mean execution time: ${results.mean.toFixed(2)}ms`);
  console.log(`Standard deviation: ${results.stdDev.toFixed(2)}ms`);
  console.log(`95% Confidence interval: [${results.confidenceInterval[0].toFixed(2)}ms, ${results.confidenceInterval[1].toFixed(2)}ms]`);
  console.log(`Minimum time: ${results.min.toFixed(2)}ms`);
  console.log(`Maximum time: ${results.max.toFixed(2)}ms`);
}

// Run the benchmark
runExampleBenchmark(); 