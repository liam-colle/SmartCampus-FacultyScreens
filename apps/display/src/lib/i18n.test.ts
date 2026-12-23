import { afterEach, describe, expect, it } from "vitest";
import { dateLocale, setLocale, t } from "./i18n";

afterEach(() => setLocale(null));

describe("language of the screen", () => {
  it("is English until the server says otherwise, and falls back to English for a sentence without a translation", () => {
    expect(t("No announcement.")).toBe("No announcement.");
    setLocale("fr");
    expect(t("No announcement.")).toBe("Aucune annonce.");
    expect(t("A sentence nobody translated")).toBe("A sentence nobody translated");
  });

  it("writes dates in French when the campus is French", () => {
    setLocale("fr");
    expect(dateLocale()).toBe("fr-FR");
  });
});
