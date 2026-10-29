const primaryLanguageSubtag = (languageTag: string): string =>
  languageTag.toLowerCase().split('-')[0];

const isSameTag = (a: string, b: string): boolean =>
  a.toLowerCase() === b.toLowerCase();

const isRegionalTag = (languageTag: string): boolean =>
  languageTag.includes('-');

const isSameLanguage = (a: string, b: string): boolean =>
  primaryLanguageSubtag(a) === primaryLanguageSubtag(b);

export const resolveLocalizedValue = (
  translations: Record<string, string> | undefined,
  preferredLanguages: (string | undefined)[],
): string | undefined => {
  const availableLanguages = Object.keys(translations ?? {});

  for (const language of preferredLanguages) {
    if (!language) {
      continue;
    }

    const sameLanguageMatches = availableLanguages.filter((available) =>
      isSameLanguage(available, language),
    );
    const exactRegionalMatch = sameLanguageMatches.find(
      (available) => isRegionalTag(available) && isSameTag(available, language),
    );
    const regionalMatch = sameLanguageMatches.find(isRegionalTag);

    const bestMatch =
      exactRegionalMatch ?? regionalMatch ?? sameLanguageMatches[0];
    if (bestMatch) {
      return translations?.[bestMatch];
    }
  }

  return undefined;
};

export const resolveLanguageTaggedValue = (
  values: { lang: string; value: string }[] | undefined,
  preferredLanguages: (string | undefined)[],
): string | undefined =>
  resolveLocalizedValue(
    Object.fromEntries((values ?? []).map(({ lang, value }) => [lang, value])),
    preferredLanguages,
  );

export const getTranslatedLabel = (
  translations: Record<string, string> | undefined,
  language: string | undefined,
  defaultLanguage: string,
) => {
  if (!language) {
    return undefined;
  }
  return resolveLocalizedValue(translations, [language, defaultLanguage]);
};
