export interface AgentFiles {
  save(name: string, bytes: Uint8Array): Promise<string>;
}
