export interface ApiFieldError {
  field: string;
  message: string;
}

interface ApiErrorDetails {
  message: string;
  fields: Record<string, string>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** Extracts the shared API error response without assuming a network payload shape. */
export const getApiErrorDetails = (error: unknown, fallback: string): ApiErrorDetails => {
  if (!isRecord(error)) {
    return { message: error instanceof Error ? error.message : fallback, fields: {} };
  }

  const body = isRecord(error.data) ? error.data : error;
  const message = typeof body.message === 'string' ? body.message : fallback;
  const fields: Record<string, string> = {};

  if (Array.isArray(body.errors)) {
    for (const item of body.errors) {
      if (isRecord(item) && typeof item.field === 'string' && typeof item.message === 'string') {
        fields[item.field] = item.message;
      }
    }
  }

  if (typeof error.error === 'string' && !body.message) {
    return { message: error.error, fields };
  }

  return { message, fields };
};

export const isUnauthorizedError = (error: unknown): boolean =>
  isRecord(error) && error.status === 401;

export const getSessionRetryMessage = (error: unknown): string => {
  const details = getApiErrorDetails(error, 'We could not refresh your session right now.');
  return `${details.message} Your current session has not been cleared. Please try again in a moment.`;
};
