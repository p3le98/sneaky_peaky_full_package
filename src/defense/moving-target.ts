import { EventEmitter } from 'events';
import { createHash } from 'crypto';
import { execSync } from 'child_process';

interface EndpointConfig {
    host: string;
    port: number;
    path: string;
    tlsFingerprint: string;
}

export class MovingTargetDefense extends EventEmitter {
    private static readonly ENDPOINT_ROTATION_INTERVAL = 60 * 60 * 1000; // 1 hour
    private static readonly TLS_ROTATION_INTERVAL = 5 * 60 * 1000; // 5 minutes
    private static readonly BPF_PROGRAM = `
        #include <linux/bpf.h>
        #include <linux/if_ether.h>
        #include <linux/ip.h>
        #include <linux/tcp.h>

        SEC("xdp")
        int xdp_prog(struct xdp_md *ctx) {
            void *data_end = (void *)(long)ctx->data_end;
            void *data = (void *)(long)ctx->data;
            
            struct ethhdr *eth = data;
            if (eth + 1 > data_end) return XDP_PASS;
            
            if (eth->h_proto != htons(ETH_P_IP)) return XDP_PASS;
            
            struct iphdr *ip = data + sizeof(struct ethhdr);
            if (ip + 1 > data_end) return XDP_PASS;
            
            if (ip->protocol != IPPROTO_TCP) return XDP_PASS;
            
            struct tcphdr *tcp = (void *)ip + (ip->ihl * 4);
            if (tcp + 1 > data_end) return XDP_PASS;
            
            // Randomize source port
            tcp->source = bpf_get_prandom_u32() & 0xFFFF;
            
            return XDP_PASS;
        }
    `;

    private currentEndpoint: EndpointConfig;
    private endpointRotationTimer: NodeJS.Timeout;
    private tlsRotationTimer: NodeJS.Timeout;
    private bpfProgramLoaded: boolean = false;

    constructor() {
        super();
        this.currentEndpoint = this.generateNewEndpoint();
        this.initializeBPF();
        this.startRotationTimers();
    }

    private initializeBPF(): void {
        try {
            // Load eBPF program using bpftool
            execSync(`echo '${MovingTargetDefense.BPF_PROGRAM}' > /tmp/xdp_prog.c`);
            execSync('clang -O2 -target bpf -c /tmp/xdp_prog.c -o /tmp/xdp_prog.o');
            execSync('bpftool prog load /tmp/xdp_prog.o /sys/fs/bpf/xdp_prog');
            execSync('bpftool net attach xdp /sys/fs/bpf/xdp_prog dev eth0');
            this.bpfProgramLoaded = true;
        } catch (error) {
            console.error('Failed to load eBPF program:', error);
            this.bpfProgramLoaded = false;
        }
    }

    private generateNewEndpoint(): EndpointConfig {
        const timestamp = Date.now();
        const hash = createHash('sha256')
            .update(timestamp.toString())
            .digest('hex');

        return {
            host: `api-${hash.substring(0, 8)}.example.com`,
            port: 443 + (parseInt(hash.substring(8, 12), 16) % 1000),
            path: `/${hash.substring(12, 20)}`,
            tlsFingerprint: this.generateTLSFingerprint()
        };
    }

    private generateTLSFingerprint(): string {
        const ciphers = [
            'TLS_AES_128_GCM_SHA256',
            'TLS_AES_256_GCM_SHA384',
            'TLS_CHACHA20_POLY1305_SHA256'
        ];
        const extensions = [
            'server_name',
            'extended_master_secret',
            'renegotiation_info'
        ];

        const randomCipher = ciphers[Math.floor(Math.random() * ciphers.length)];
        const randomExtensions = extensions
            .sort(() => Math.random() - 0.5)
            .slice(0, Math.floor(Math.random() * extensions.length) + 1);

        return `${randomCipher}:${randomExtensions.join(',')}`;
    }

    private startRotationTimers(): void {
        this.endpointRotationTimer = setInterval(() => {
            this.rotateEndpoint();
        }, MovingTargetDefense.ENDPOINT_ROTATION_INTERVAL);

        this.tlsRotationTimer = setInterval(() => {
            this.rotateTLSFingerprint();
        }, MovingTargetDefense.TLS_ROTATION_INTERVAL);
    }

    private rotateEndpoint(): void {
        const oldEndpoint = this.currentEndpoint;
        this.currentEndpoint = this.generateNewEndpoint();
        this.emit('endpointRotated', {
            old: oldEndpoint,
            new: this.currentEndpoint
        });
    }

    private rotateTLSFingerprint(): void {
        const oldFingerprint = this.currentEndpoint.tlsFingerprint;
        this.currentEndpoint.tlsFingerprint = this.generateTLSFingerprint();
        this.emit('tlsFingerprintRotated', {
            old: oldFingerprint,
            new: this.currentEndpoint.tlsFingerprint
        });
    }

    public getCurrentEndpoint(): EndpointConfig {
        return { ...this.currentEndpoint };
    }

    public cleanup(): void {
        clearInterval(this.endpointRotationTimer);
        clearInterval(this.tlsRotationTimer);
        
        if (this.bpfProgramLoaded) {
            try {
                execSync('bpftool net detach xdp dev eth0');
                execSync('rm /sys/fs/bpf/xdp_prog');
            } catch (error) {
                console.error('Failed to cleanup eBPF program:', error);
            }
        }
    }
} 