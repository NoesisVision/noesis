/**
 * What handles one command or query. Each use case has a factory that closes
 * over the ports it needs and returns one.
 */
export interface Handler<Input, Output> {
  handle(input: Input): Promise<Output>;
}
