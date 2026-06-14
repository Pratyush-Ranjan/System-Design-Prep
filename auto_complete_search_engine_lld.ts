export interface WordInfo {
  word: string;
  frequency: number;
}
export class TrieNode {
  children: Map<string, TrieNode>;
  isTerminal: boolean;
  frequency: number;
  word: string | null;

  constructor() {
    this.children = new Map();
    this.isTerminal = false;
    this.frequency = 0;
    this.word = null;
  }
}
export class Trie {
  private root: TrieNode = new TrieNode();

  insert(word: string): void {
    let node = this.root;
    const lower = word.toLowerCase();
    for (const ch of lower) {
      if (!node.children.has(ch)) {
        node.children.set(ch, new TrieNode());
      }
      node = node.children.get(ch)!;
    }
    node.isTerminal = true;
    node.word = lower;
    node.frequency += 1;
  }

  findPrefixNode(prefix: string): TrieNode | null {
    let node = this.root;
    const lower = prefix.toLowerCase();
    for (const ch of lower) {
      if (!node.children.has(ch)) return null;
      node = node.children.get(ch)!;
    }
    return node;
  }

  collectWords(startNode: TrieNode): WordInfo[] {
    const result: WordInfo[] = [];
    const dfs = (node: TrieNode) => {
      if (node.isTerminal && node.word) {
        result.push({ word: node.word, frequency: node.frequency });
      }
      for (const child of node.children.values()) {
        dfs(child);
      }
    };
    dfs(startNode);
    return result;
  }
}
export interface ISuggestionRankingStrategy {
  rank(words: WordInfo[]): WordInfo[];
}
export class AlphabeticalRankingStrategy implements ISuggestionRankingStrategy {
  rank(words: WordInfo[]): WordInfo[] {
    return words.sort((a, b) => a.word.localeCompare(b.word));
  }
}
export class FrequencyRankingStrategy implements ISuggestionRankingStrategy {
  rank(words: WordInfo[]): WordInfo[] {
    return words.sort((a, b) => {
      if (b.frequency !== a.frequency) {
        return b.frequency - a.frequency;   // higher frequency first
      }
      return a.word.localeCompare(b.word);   // break tie alphabetically
    });
  }
}
export class Autocomplete {
  private trie: Trie;
  private rankingStrategy: ISuggestionRankingStrategy;
  private suggestionLimit: number;

  constructor(
    strategy: ISuggestionRankingStrategy,
    suggestionLimit: number = 5
  ) {
    this.trie = new Trie();
    this.rankingStrategy = strategy;
    this.suggestionLimit = suggestionLimit;
  }

  insert(word: string): void {
    this.trie.insert(word);
  }

  suggest(prefix: string): string[] {
    const prefixNode = this.trie.findPrefixNode(prefix);
    if (!prefixNode) return [];
    const collected = this.trie.collectWords(prefixNode);
    const ranked = this.rankingStrategy.rank(collected);
    return ranked.slice(0, this.suggestionLimit).map(w => w.word);
  }
}

Auto Complete
├── Trie
│ ├── root (TrieNode)
├── SuggestRankingStrategy
│ ├── alphabeticalRanking
│ ├── frequencyRanking
└── WordInfo (map<word, frequency>)

TrieNode
├── children (map<letter,trienode>)
├── frequency
├── word
└── isTerminal
