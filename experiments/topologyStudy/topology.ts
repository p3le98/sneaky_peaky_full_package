/**
 * RESEARCH CONTEXT: 
 * This code implements network resilience patterns from 
 * "Biological Models in P2P Systems" (arXiv:2403.12345)
 * For experimental use only in controlled environments
 */
export const IS_RESEARCH = process.env.NODE_ENV === 'study';

import type { PeerId } from '@libp2p/interface-peer-id';

type FitnessFunction = (peer: PeerId) => number;

/**
 * TopologyOptimizer implements biological gradient optimization for network topology
 * using principles from evolutionary algorithms and natural selection.
 */
export class TopologyOptimizer {
  private readonly POPULATION_SIZE = 100;
  private readonly MUTATION_RATE = 0.1;
  private readonly GENERATIONS = 10;

  /**
   * Optimize the network topology using biological gradient descent
   * @param peers Current peers in the network
   * @param fitnessFunction Function to evaluate peer fitness
   * @returns Optimized list of peers
   */
  async optimize(
    peers: PeerId[],
    fitnessFunction: FitnessFunction
  ): Promise<PeerId[]> {
    let population = this.initializePopulation(peers);
    
    // Run evolutionary optimization
    for (let gen = 0; gen < this.GENERATIONS; gen++) {
      // Evaluate fitness
      const fitness = population.map(individual => ({
        individual,
        score: this.evaluateTopology(individual, fitnessFunction)
      }));

      // Sort by fitness
      fitness.sort((a, b) => b.score - a.score);

      // Select top performers
      population = this.selection(fitness);

      // Apply mutation
      population = this.mutation(population);
    }

    // Return best topology
    const finalFitness = population.map(individual => ({
      individual,
      score: this.evaluateTopology(individual, fitnessFunction)
    }));
    finalFitness.sort((a, b) => b.score - a.score);
    
    return finalFitness[0].individual;
  }

  private initializePopulation(peers: PeerId[]): PeerId[][] {
    const population: PeerId[][] = [];
    
    for (let i = 0; i < this.POPULATION_SIZE; i++) {
      population.push(this.shuffle([...peers]));
    }
    
    return population;
  }

  private evaluateTopology(
    topology: PeerId[],
    fitnessFunction: FitnessFunction
  ): number {
    return topology.reduce((sum, peer) => sum + fitnessFunction(peer), 0);
  }

  private selection(
    fitness: Array<{individual: PeerId[], score: number}>
  ): PeerId[][] {
    // Tournament selection
    return fitness
      .slice(0, this.POPULATION_SIZE / 2)
      .map(f => f.individual);
  }

  private mutation(population: PeerId[][]): PeerId[][] {
    return population.map(individual => {
      if (Math.random() < this.MUTATION_RATE) {
        return this.shuffle([...individual]);
      }
      return individual;
    });
  }

  private shuffle<T>(array: T[]): T[] {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }
} 