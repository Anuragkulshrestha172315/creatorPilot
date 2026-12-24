export type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T;
};

export type HealthData = {
  db: 'connected';
};

export const getHealth = async (signal?: AbortSignal): Promise<ApiResponse<HealthData>> => {
  const response = await fetch('/api/v1/health', { signal });
  const result: ApiResponse<HealthData> = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Unable to load database status.');
  }

  return result;
};
