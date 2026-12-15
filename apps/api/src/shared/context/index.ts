import { AsyncLocalStorage } from "node:async_hooks";

export type RequestContext = {
  userId: string;
  businessProcessId: string;
  client?: unknown;
};

const storage = new AsyncLocalStorage<RequestContext>();

export function runWithContext<T>(context: RequestContext, fn: () => T): T {
  return storage.run(context, fn);
}

export function getContext(): RequestContext {
  const context = storage.getStore();
  if (!context)
    throw new Error("getContext() called outside a request context");
  return context;
}
