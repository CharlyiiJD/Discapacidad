import { createAssistantHandler } from './handler.ts'

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (request: Request) => Promise<Response>): void }
Deno.serve(createAssistantHandler((name) => Deno.env.get(name)))
