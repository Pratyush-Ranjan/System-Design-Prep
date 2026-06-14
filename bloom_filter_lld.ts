(type of set to check if something exist, just that set will store whole element so 50-60 mb, bloom filter is just boolean array so 1-2mb)

interface HashStrategy {
	hash(element: string, seed: number, bitArraySize: number): number;
}
class MurmurHashStrategy implements HashStrategy {
  hash(element: string, seed: number, bitArraySize: number): number {
    let h = seed;

    for (let i = 0; i < element.length; i++) {
      h ^= element.charCodeAt(i);
      h = Math.imul(h, 0x5bd1e995);
      h ^= (h >>> 13);
    }

    // Finalization mix
    h ^= (h >>> 16);
    h = Math.imul(h, 0x85ebca6b);
    h ^= (h >>> 13);

    return Math.abs(h % bitArraySize);
  }
}
class DJB2HashStrategy implements HashStrategy {
  hash(element: string, seed: number, bitArraySize: number): number {
    let hash = 5381 + seed;

    for (let i = 0; i < element.length; i++) {
      hash = ((hash << 5) + hash) + element.charCodeAt(i); // hash * 33 + c
    }

    return Math.abs(hash % bitArraySize);
  }
}
class BitArray {
  private bits: boolean[];
  private readonly _size: number;

  constructor(size: number) {
    this.bits = new Array<boolean>(size).fill(false);
    this._size = size;
  }

  set(position: number): void {
    this.bits[position] = true;
  }

  get(position: number): boolean {
    return this.bits[position];
  }

  clear(): void {
    this.bits.fill(false);
  }

  size(): number {
    return this._size;
  }
}
class BloomFilterConfig {
  readonly expectedElements: number;
  readonly falsePositiveRate: number;
  readonly bitArraySize: number;
  readonly numHashFunctions: number;

  constructor(expectedElements: number, falsePositiveRate: number) {
    this.expectedElements = expectedElements;
    this.falsePositiveRate = falsePositiveRate;

    // m = -(n * ln(p)) / (ln(2))^2
    this.bitArraySize = Math.ceil(
      -(expectedElements * Math.log(falsePositiveRate)) / (Math.log(2) * Math.log(2))
    );

    // k = (m / n) * ln(2)
    this.numHashFunctions = Math.max(1, Math.round(
      (this.bitArraySize / expectedElements) * Math.log(2)
    ));
  }
}
class BloomFilter {
  private readonly config: BloomFilterConfig;
  private readonly bitArray: BitArray;
  private readonly hashStrategy: HashStrategy;

  private constructor(config: BloomFilterConfig, hashStrategy: HashStrategy) {
    this.config = config;
    this.bitArray = new BitArray(config.bitArraySize);
    this.hashStrategy = hashStrategy;
  }

  add(element: string): void {
    if (element == null) {
      throw new Error("Element cannot be null");
    }

    for (let i = 0; i < this.config.numHashFunctions; i++) {
      const position = this.hashStrategy.hash(element, i, this.config.bitArraySize);
      this.bitArray.set(position);
    }
  }
  mightContain(element: string): boolean {
    if (element == null) {
      throw new Error("Element cannot be null");
    }
    for (let i = 0; i < this.config.numHashFunctions; i++) {
      const position = this.hashStrategy.hash(element, i, this.config.bitArraySize);
      if (!this.bitArray.get(position)) {
        return false;
      }
    }
    return true;
  }
  clear(): void {
    this.bitArray.clear();
  }
  getConfig(): BloomFilterConfig {
    return this.config;
  }
  static createBuilder(expectedElements: number): BloomFilterBuilder {
    return new BloomFilterBuilder(expectedElements);
  }
}

class BloomFilterBuilder {
  private readonly expectedElements: number;
  private _falsePositiveRate: number = 0.01;
  private _hashStrategy: HashStrategy = new MurmurHashStrategy();

  constructor(expectedElements: number) {
    this.expectedElements = expectedElements;
  }

  falsePositiveRate(rate: number): BloomFilterBuilder {
    this._falsePositiveRate = rate;
    return this;
  }

  hashStrategy(strategy: HashStrategy): BloomFilterBuilder {
    this._hashStrategy = strategy;
    return this;
  }

  build(): BloomFilter {
    if (this.expectedElements <= 0) {
      throw new Error("Expected elements must be positive");
    }
    if (this._falsePositiveRate <= 0 || this._falsePositiveRate >= 1) {
      throw new Error("False positive rate must be between 0 and 1 (exclusive)");
    }
    const config = new BloomFilterConfig(this.expectedElements, this._falsePositiveRate);
    return new (BloomFilter as any)(config, this._hashStrategy);
  }
}

BloomFilter
├── BloomFilterConfig
│ ├── expectedElements
| ├── bitArraySize
| ├── numTimesHashFunction
│ └── falsePositiveRate
├── BitArray
│ └── bits (array<boolean>)
├── HashingStrategy
│ ├── Murmur
│ ├── DJB2
└── BloomFilterBuilder
