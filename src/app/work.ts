// What a screen asked the engine and what it answered, kept in memory for this visit: coming back to a screen shows its
// answer at once. Nothing is stored; deleting everything forgets it (profiles.ts).
const KEEP = 60;
type Asked = { promise: Promise<unknown>; answer?: unknown };
const asked = new Map<string, Asked>();

/** The answer to `key` if it is here already. */
export const answerTo = <T,>(key: string): T | undefined => asked.get(key)?.answer as T | undefined;

/** Ask once: the same question again gets the same answer. A question that failed can be asked again. */
export function ask<T>(key: string, run: () => Promise<T>): Promise<T> {
  const was = asked.get(key);
  if (was) return was.promise as Promise<T>;
  const now: Asked = {
    promise: run().then((answer) => { now.answer = answer; return answer; }, (e: unknown) => { asked.delete(key); throw e; }),
  };
  asked.set(key, now);
  if (asked.size > KEEP) asked.delete(asked.keys().next().value!);
  return now.promise as Promise<T>;
}

export const forgetWork = () => asked.clear();
