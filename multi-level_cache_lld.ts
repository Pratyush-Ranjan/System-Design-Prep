Multi-level Cache <list of cachelevel>
Cachelevel (capacity, map<key, cacheEntry>, evictionPolicy)
EvictionPolicy
-> LRU (DLL, map<key, dll node>)
-> LFU (map<key, freq>, map<freq, set<keys>)
CacheEntry (value, ttl, created_at)

class CacheEntry {
    private readonly createdAt: number;

    constructor(
        private readonly key: string,
        private value: string,
        private readonly ttlMs: number
    ) {
        this.createdAt = Date.now();
    }

    public getKey(): string {
        return this.key;
    }

    public getValue(): string {
        return this.value;
    }

    public setValue(value: string): void {
        this.value = value;
    }

    public isExpired(): boolean {
        if (this.ttlMs <= 0) return false;
        return Date.now() - this.createdAt > this.ttlMs;
    }

    public toString(): string {
        return `${this.key}=${this.value}${this.isExpired() ? " [EXPIRED]" : ""}`;
    }
}

interface EvictionPolicy {
    onAccess(key: string): void;

    onInsert(key: string): void;

    evict(): string | null;

    remove(key: string): void;
}

class LRUNode {
    public prev: LRUNode | null = null;
    public next: LRUNode | null = null;

    constructor(public key: string) {}
}

class LRUEviction implements EvictionPolicy {

    private readonly head: LRUNode;
    private readonly tail: LRUNode;

    private readonly map = new Map<string, LRUNode>();

    constructor() {
        this.head = new LRUNode("");
        this.tail = new LRUNode("");

        this.head.next = this.tail;
        this.tail.prev = this.head;
    }

    public onAccess(key: string): void {
        const node = this.map.get(key);

        if (!node) return;

        this.removeNode(node);
        this.addToHead(node);
    }

    public onInsert(key: string): void {
        const node = new LRUNode(key);

        this.map.set(key, node);

        this.addToHead(node);
    }

    public evict(): string | null {
        if (this.tail.prev === this.head) {
            return null;
        }

        const victim = this.tail.prev!;

        this.removeNode(victim);

        this.map.delete(victim.key);

        return victim.key;
    }

    public remove(key: string): void {
        const node = this.map.get(key);

        if (!node) return;

        this.removeNode(node);

        this.map.delete(key);
    }

    private addToHead(node: LRUNode): void {
        node.next = this.head.next;
        node.prev = this.head;

        this.head.next!.prev = node;
        this.head.next = node;
    }

    private removeNode(node: LRUNode): void {
        node.prev!.next = node.next;
        node.next!.prev = node.prev;
    }
}

class LFUEviction implements EvictionPolicy {

    // key -> frequency
    private readonly keyFreq = new Map<string, number>();

    // frequency -> keys with that frequency
    private readonly freqKeys = new Map<number, Set<string>>();

    private minFreq = 0;

    public onAccess(key: string): void {

        if (!this.keyFreq.has(key)) {
            return;
        }

        const freq = this.keyFreq.get(key)!;

        this.keyFreq.set(key, freq + 1);

        const keys = this.freqKeys.get(freq)!;

        keys.delete(key);

        if (keys.size === 0) {
            this.freqKeys.delete(freq);

            if (this.minFreq === freq) {
                this.minFreq++;
            }
        }

        if (!this.freqKeys.has(freq + 1)) {
            this.freqKeys.set(freq + 1, new Set<string>());
        }

        this.freqKeys.get(freq + 1)!.add(key);
    }

    public onInsert(key: string): void {

        this.keyFreq.set(key, 1);

        if (!this.freqKeys.has(1)) {
            this.freqKeys.set(1, new Set<string>());
        }

        this.freqKeys.get(1)!.add(key);

        this.minFreq = 1;
    }

    public evict(): string | null {

        const keys = this.freqKeys.get(this.minFreq);

        if (!keys || keys.size === 0) {
            return null;
        }

        // Remove oldest key having minimum frequency
        const victim = keys.values().next().value as string;

        keys.delete(victim);

        if (keys.size === 0) {
            this.freqKeys.delete(this.minFreq);
        }

        this.keyFreq.delete(victim);

        return victim;
    }

    public remove(key: string): void {

        if (!this.keyFreq.has(key)) {
            return;
        }

        const freq = this.keyFreq.get(key)!;

        this.keyFreq.delete(key);

        const keys = this.freqKeys.get(freq);

        if (!keys) {
            return;
        }

        keys.delete(key);

        if (keys.size === 0) {
            this.freqKeys.delete(freq);

            if (this.minFreq === freq) {
                this.minFreq++;
            }
        }
    }
}

class CacheLevel {

    private readonly store = new Map<string, CacheEntry>();

    private hits = 0;
    private misses = 0;

    constructor(
        private readonly name: string,
        private readonly capacity: number,
        private readonly evictionPolicy: EvictionPolicy,
        private readonly defaultTTL: number
    ) {}

    public get(key: string): string | null {

        const entry = this.store.get(key);

        if (!entry) {
            this.misses++;
            return null;
        }

        if (entry.isExpired()) {
            this.delete(key);
            this.misses++;
            return null;
        }

        this.hits++;

        this.evictionPolicy.onAccess(key);

        return entry.getValue();
    }

    public put(
        key: string,
        value: string,
        ttl: number = this.defaultTTL
    ): void {

        if (this.store.has(key)) {
            this.store.get(key)!.setValue(value);
            this.evictionPolicy.onAccess(key);
            return;
        }

        if (this.store.size >= this.capacity) {

            const evictedKey = this.evictionPolicy.evict();

            if (evictedKey) {

                this.store.delete(evictedKey);

                console.log(
                    `[${this.name}] Evicted ${evictedKey}`
                );
            }
        }

        this.store.set(
            key,
            new CacheEntry(
                key,
                value,
                ttl
            )
        );

        this.evictionPolicy.onInsert(key);
    }

    public delete(key: string): void {

        if (this.store.delete(key)) {
            this.evictionPolicy.remove(key);
        }
    }

    public containsKey(key: string): boolean {

        const entry = this.store.get(key);

        if (!entry) {
            return false;
        }

        if (entry.isExpired()) {
            this.delete(key);
            return false;
        }

        return true;
    }

    public getName(): string {
        return this.name;
    }

    public getHits(): number {
        return this.hits;
    }

    public getMisses(): number {
        return this.misses;
    }

    public getSize(): number {
        return this.store.size;
    }

    public getCapacity(): number {
        return this.capacity;
    }
}

class MultiLevelCache {

    constructor(
        private readonly levels: CacheLevel[]
    ) {

        if (levels.length === 0) {
            throw new Error(
                "At least one cache level is required."
            );
        }
    }

    public get(key: string): string | null {

        for (let i = 0; i < this.levels.length; i++) {

            const value = this.levels[i].get(key);

            if (value !== null) {

                console.log(
                    `Hit in ${this.levels[i].getName()}`
                );

                // Promote to upper levels

                for (let j = i - 1; j >= 0; j--) {
                    this.levels[j].put(
                        key,
                        value
                    );
                }

                return value;
            }
        }

        console.log(
            `Miss in all cache levels`
        );

        return null;
    }

    public put(
        key: string,
        value: string,
        ttl?: number
    ): void {

        // Write Through

        for (const level of this.levels) {

            level.put(
                key,
                value,
                ttl
            );
        }
    }

    public delete(key: string): void {

        for (const level of this.levels) {
            level.delete(key);
        }
    }

    public printStats(): void {

        console.log("\n------ Cache Stats ------");

        for (const level of this.levels) {

            console.log(
                `${level.getName()} | Size=${level.getSize()}/${level.getCapacity()} | Hits=${level.getHits()} | Misses=${level.getMisses()}`
            );
        }
    }
}
