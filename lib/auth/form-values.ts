function stringFormValue(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/**
 * Reads credentials from a form without changing the password. Emails are identity
 * fields, so harmless accidental surrounding whitespace is removed before Auth sees it.
 */
export function credentialFormValues(formData: FormData): { email: string; password: string } {
  return {
    email: stringFormValue(formData, "email").trim(),
    password: stringFormValue(formData, "password"),
  };
}

export function trimmedFormValue(formData: FormData, name: string): string {
  return stringFormValue(formData, name).trim();
}
