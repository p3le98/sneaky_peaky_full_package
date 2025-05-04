export class MarkovChain {
    private states: Map<number, Map<number, number>>;
    private currentState: number | null;
    private stateHistory: number[];

    constructor() {
        this.states = new Map();
        this.currentState = null;
        this.stateHistory = [];
    }

    public addTransition(from: number, to: number): void {
        if (!this.states.has(from)) {
            this.states.set(from, new Map());
        }

        const transitions = this.states.get(from)!;
        transitions.set(to, (transitions.get(to) || 0) + 1);
    }

    public nextState(): number {
        if (this.currentState === null || !this.states.has(this.currentState)) {
            // Initialize with a random state if no history
            this.currentState = Math.floor(Math.random() * 1000);
            return this.currentState;
        }

        const transitions = this.states.get(this.currentState)!;
        const total = Array.from(transitions.values()).reduce((a, b) => a + b, 0);
        let random = Math.random() * total;
        let nextState = this.currentState;

        for (const [state, count] of transitions) {
            random -= count;
            if (random <= 0) {
                nextState = state;
                break;
            }
        }

        this.currentState = nextState;
        this.stateHistory.push(nextState);
        
        // Keep history bounded
        if (this.stateHistory.length > 1000) {
            this.stateHistory.shift();
        }

        return nextState;
    }

    public getStateHistory(): number[] {
        return [...this.stateHistory];
    }

    public getTransitionProbability(from: number, to: number): number {
        if (!this.states.has(from)) {
            return 0;
        }

        const transitions = this.states.get(from)!;
        const total = Array.from(transitions.values()).reduce((a, b) => a + b, 0);
        
        if (total === 0) {
            return 0;
        }

        return (transitions.get(to) || 0) / total;
    }

    public getStateEntropy(state: number): number {
        if (!this.states.has(state)) {
            return 0;
        }

        const transitions = this.states.get(state)!;
        const total = Array.from(transitions.values()).reduce((a, b) => a + b, 0);
        
        if (total === 0) {
            return 0;
        }

        let entropy = 0;
        for (const count of transitions.values()) {
            const probability = count / total;
            entropy -= probability * Math.log2(probability);
        }

        return entropy;
    }

    public getAverageEntropy(): number {
        if (this.states.size === 0) {
            return 0;
        }

        let totalEntropy = 0;
        for (const state of this.states.keys()) {
            totalEntropy += this.getStateEntropy(state);
        }

        return totalEntropy / this.states.size;
    }
} 