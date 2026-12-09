export interface SourceRepository {
  readonly name: string;
  headCommit(): Promise<string | null>;
}
