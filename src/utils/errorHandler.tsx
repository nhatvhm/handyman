import i18n from "../i18n";

export type AppError = {
  code: string;
  message: string;
};

function normalizeKey(input: string): string {
    return input.toString().trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");
}
  

/**
 * Normalize an error from Axios or any other source.
 */
export function normalizeError(error: any): AppError {
    const code =
        error?.response?.data?.code ||
        error?.code ||
        "unknown_error";

    const rawMsg =
        error?.response?.data?.message ||
        error?.message ||
        "unknown_error";

    const normalizedCode = normalizeKey(code);
    const normalizedMsg = normalizeKey(rawMsg);
  
    // Priority key "errors.code" in i18n
    let message: string;
    if (i18n.exists(`errors.${normalizedCode}`)) {
        message = i18n.t(`errors.${normalizedCode}`);
    } else if (i18n.exists(`errors.${normalizedMsg}`)) {
        message = i18n.t(`errors.${normalizedMsg}`);
    } else {
        message = rawMsg; // fallback original text
    }

    return { code: normalizedCode, message };
  }