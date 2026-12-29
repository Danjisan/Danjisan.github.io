import { describe, expect, it } from "vitest";
import {
  describeAuthError,
  isAlreadyRegistered,
  isCaptchaFailed,
  isEmailNotConfirmed,
  isSamePassword,
} from "./authErrors";

describe("authErrors", () => {
  it("recunoaște CAPTCHA respins și nu-l confundă cu parola greșită", () => {
    expect(isCaptchaFailed({ code: "captcha_failed" })).toBe(true);
    expect(
      isCaptchaFailed({ message: "captcha protection: request disallowed (no-captcha-response)" }),
    ).toBe(true);
    expect(isCaptchaFailed({ code: "invalid_credentials" })).toBe(false);
    expect(describeAuthError({ code: "captcha_failed" }, "login")).toMatch(/anti-robot/);
    expect(describeAuthError({ code: "captcha_failed" }, "signup")).toMatch(/anti-robot/);
  });

  it("recunoaște contul neconfirmat după cod sau mesaj", () => {
    expect(isEmailNotConfirmed({ code: "email_not_confirmed" })).toBe(true);
    expect(isEmailNotConfirmed({ message: "Email not confirmed" })).toBe(true);
    expect(isEmailNotConfirmed({ code: "invalid_credentials" })).toBe(false);
  });

  it("recunoaște emailul deja înregistrat", () => {
    expect(isAlreadyRegistered({ code: "user_already_exists" })).toBe(true);
    expect(isAlreadyRegistered({ message: "User already registered" })).toBe(true);
    expect(isAlreadyRegistered({ code: "weak_password" })).toBe(false);
  });

  it("la login nu dezvăluie dacă emailul există", () => {
    expect(describeAuthError({ code: "invalid_credentials" }, "login")).toBe(
      "Email sau parolă incorecte.",
    );
    expect(describeAuthError({ code: "user_not_found" }, "login")).toBe(
      "Email sau parolă incorecte.",
    );
  });

  it("traduce erorile frecvente", () => {
    expect(describeAuthError({ status: 429 }, "signup")).toMatch(/Prea multe/);
    expect(
      describeAuthError({ code: "over_email_send_rate_limit" }, "resend"),
    ).toMatch(/Prea multe/);
    expect(describeAuthError({ code: "weak_password" }, "signup")).toMatch(
      /prea slabă/,
    );
    expect(
      describeAuthError({ code: "email_address_invalid" }, "signup"),
    ).toMatch(/nu e validă/);
    expect(
      describeAuthError({ name: "AuthRetryableFetchError" }, "login"),
    ).toMatch(/conecta/);
  });

  it("la resetare: parola identică cu cea veche nu e luată drept parolă slabă", () => {
    const supabaseMessage =
      "New password should be different from the old password.";
    expect(isSamePassword({ code: "same_password" })).toBe(true);
    expect(isSamePassword({ message: supabaseMessage })).toBe(true);
    expect(isSamePassword({ code: "weak_password" })).toBe(false);
    for (const error of [{ code: "same_password" }, { message: supabaseMessage }]) {
      expect(describeAuthError(error, "new-password")).toBe(
        "Parola nouă trebuie să fie diferită de cea veche. Dacă ți-ai amintit-o, poți intra direct cu ea.",
      );
    }
  });

  it("la resetare: spune motivul pentru celelalte refuzuri", () => {
    const describeReset = (error: Parameters<typeof describeAuthError>[0]) =>
      describeAuthError(error, "new-password");
    expect(describeReset({ code: "weak_password" })).toMatch(/prea slabă/);
    expect(describeReset({ status: 429 })).toMatch(/Prea multe/);
    expect(describeReset({ name: "AuthRetryableFetchError" })).toMatch(/conecta/);
    for (const error of [
      { message: "Auth session missing!" },
      { code: "session_expired" },
      { code: "session_not_found" },
      { code: "bad_jwt" },
    ]) {
      expect(describeReset(error)).toBe(
        "Linkul a expirat sau e invalid. Cere unul nou.",
      );
    }
    expect(describeReset({ message: "Something odd" })).toBe(
      "Nu am putut salva parola. Încearcă din nou.",
    );
  });

  it("la cererea linkului: erorile se văd, cu text neutru", () => {
    expect(describeAuthError({ code: "captcha_failed" }, "resend")).toMatch(/anti-robot/);
    expect(
      describeAuthError({ name: "AuthRetryableFetchError" }, "resend"),
    ).toMatch(/conecta/);
    expect(describeAuthError({ code: "user_not_found" }, "resend")).toBe(
      describeAuthError({ message: "Something odd" }, "resend"),
    );
  });

  it("are un mesaj implicit în română", () => {
    expect(describeAuthError({ message: "Something odd" }, "signup")).toBe(
      "Nu am putut crea contul. Încearcă din nou.",
    );
  });
});
