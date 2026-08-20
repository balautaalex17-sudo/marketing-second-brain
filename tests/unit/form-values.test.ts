import { describe, expect, it } from "vitest";

import { credentialFormValues, trimmedFormValue } from "@/lib/auth/form-values";

describe("authentication form values", () => {
  it("trims identity and return-path fields", () => {
    const formData = new FormData();
    formData.set("email", "  learner@example.com  ");
    formData.set("next", "  /dashboard?view=home  ");

    expect(credentialFormValues(formData).email).toBe("learner@example.com");
    expect(trimmedFormValue(formData, "next")).toBe("/dashboard?view=home");
  });

  it("preserves leading and trailing password spaces exactly", () => {
    const formData = new FormData();
    formData.set("email", "  learner@example.com  ");
    formData.set("password", "  a password with spaces  ");

    expect(credentialFormValues(formData)).toEqual({
      email: "learner@example.com",
      password: "  a password with spaces  ",
    });
  });
});
