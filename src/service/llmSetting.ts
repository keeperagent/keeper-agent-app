import { IPreference, LLMProvider } from "@/electron/type";

export const isLLMConfigured = (
  preference: IPreference | null | undefined,
  provider: LLMProvider,
): boolean => {
  if (!preference) {
    return false;
  }

  switch (provider) {
    case LLMProvider.CLAUDE:
      return (
        Boolean(preference.useClaudeCLI) ||
        (Boolean(preference.anthropicApiKey) &&
          Boolean(preference.anthropicModel))
      );
    case LLMProvider.OPENAI:
      return (
        Boolean(preference.useCodexCLI) ||
        (Boolean(preference.openAIApiKey) && Boolean(preference.openAIModel))
      );
    case LLMProvider.GEMINI:
      return (
        Boolean(preference.googleGeminiApiKey) &&
        Boolean(preference.googleGeminiModel)
      );
    case LLMProvider.OPENROUTER:
      return (
        Boolean(preference.openRouterApiKey) &&
        Boolean(preference.openRouterModel)
      );
    case LLMProvider.OLLAMA:
      return Boolean(preference.ollamaModel);
    default:
      return false;
  }
};
