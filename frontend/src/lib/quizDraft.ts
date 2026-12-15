export const quizPrefix = (id?: number) => `chance.quiz.${id ?? "guest"}.`;

/** Discard unscoped drafts from older clients as well as other accounts' answers. */
export function clearQuizDrafts(keepUserId?: number) {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (!key.startsWith("chance.quiz.")) continue;
      if (keepUserId !== undefined && key.startsWith(quizPrefix(keepUserId))) continue;
      sessionStorage.removeItem(key);
    }
  } catch {
    // Storage can be disabled in private browsing.
  }
}
