export class Document {
  constructor(public id: number, public content: string) {}
}
export class InvertedIndex {
  private index: Map<string, Map<number, number>> = new Map();

  addDocument(doc: Document): void {
    const words = doc.content.toLowerCase().split(/\W+/);

    for (const word of words) {
      if (!word) continue;

      if (!this.index.has(word)) {
        this.index.set(word, new Map());
      }

      const docMap = this.index.get(word)!;
      docMap.set(doc.id, (docMap.get(doc.id) || 0) + 1);
    }
  }

  getDocs(word: string): Map<number, number> {
    return this.index.get(word.toLowerCase()) || new Map();
  }
}
export interface RankingStrategy {
  rank(docs: Map<number, number>): number[];
}
export class FrequencyRankingStrategy implements RankingStrategy {
  rank(docs: Map<number, number>): number[] {
    return Array.from(docs.entries())
      .sort((a, b) => b[1] - a[1]) // sort by frequency desc
      .map(entry => entry[0]);     // return docIds
  }
}
export class SearchEngine {
  private index = new InvertedIndex();
  private documents = new Map<number, Document>();

  constructor(private rankingStrategy: RankingStrategy) {}

  indexDocuments(docs: Document[]): void {
    for (const doc of docs) {
      this.documents.set(doc.id, doc);
      this.index.addDocument(doc);
    }
  }

  search(keyword: string): Document[] {
    const docMap = this.index.getDocs(keyword);
    const rankedIds = this.rankingStrategy.rank(docMap);

    return rankedIds.map(id => this.documents.get(id)!);
  }
}

Search Engine
├── Inverted Index
│ ├── index (map<word, map<docId, wordFrequencyInDoc>>)
├── RankingStrategy
│ ├── FrequencyRanking (docIds[] -> sorted in desc of word frequency)
└── Document
