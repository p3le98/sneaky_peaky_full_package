import { createHash } from 'crypto';

// Emoji mapping for hash visualization
const EMOJI_MAP = [
    '😀', '😃', '😄', '😁', '😅', '😆', '🤣', '😂',
    '🙂', '🙃', '😉', '😊', '😇', '🥰', '😍', '🤩',
    '😘', '😗', '😚', '😙', '😋', '😛', '😜', '🤪',
    '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨'
];

export class EmojiHash {
    private static readonly EMOJI_LIST = [
        '😀', '😃', '😄', '😁', '😅', '😆', '🤣', '😂', '🙂', '🙃',
        '😉', '😊', '😇', '🥰', '😍', '🤩', '😘', '😗', '😚', '😙',
        '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔',
        '🤐', '🤨', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '🤥',
        '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮'
    ];

    private static readonly HASH_LENGTH = 32; // SHA-256 produces 32 bytes

    // Convert SHA-256 hash to emoji sequence
    public static hashToEmoji(input: string): string {
        const hash = createHash('sha256')
            .update(input)
            .digest();

        let emojiSequence = '';
        for (let i = 0; i < hash.length; i++) {
            // Use 5 bits per emoji (32 emojis = 2^5)
            const emojiIndex = hash[i] % EMOJI_MAP.length;
            emojiSequence += EMOJI_MAP[emojiIndex];
        }

        return emojiSequence;
    }

    public encrypt(message: string): string {
        const hash = createHash('sha256').update(message).digest('hex');
        let result = '';
        
        // Convert hash to emoji sequence
        for (let i = 0; i < hash.length; i += 2) {
            const hexPair = hash.substring(i, i + 2);
            const index = parseInt(hexPair, 16) % EmojiHash.EMOJI_LIST.length;
            result += EmojiHash.EMOJI_LIST[index];
        }

        return result;
    }

    public decrypt(emojiMessage: string): string {
        // Note: This is a one-way hash, we can't actually decrypt
        // We return a placeholder message to indicate the message was received
        return '[Message received via emoji hash]';
    }

    // Generate fingerprint for message verification
    public static generateFingerprint(message: string, recipient: string, timestamp: number): string {
        const data = `${message}:${recipient}:${timestamp}`;
        const hash = createHash('sha256').update(data).digest('hex');
        let result = '';
        
        // Convert hash to emoji sequence
        for (let i = 0; i < hash.length; i += 2) {
            const hexPair = hash.substring(i, i + 2);
            const index = parseInt(hexPair, 16) % EmojiHash.EMOJI_LIST.length;
            result += EmojiHash.EMOJI_LIST[index];
        }

        return result;
    }

    // Verify message integrity using emoji fingerprint
    public static verifyFingerprint(
        message: string,
        sender: string,
        timestamp: number,
        fingerprint: string
    ): boolean {
        const expectedFingerprint = this.generateFingerprint(message, sender, timestamp);
        return expectedFingerprint === fingerprint;
    }
} 