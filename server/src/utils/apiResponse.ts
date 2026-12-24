type ApiResponseOptions<T> = {
  message: string;
  data: T;
};

export const apiResponse = <T>({ message, data }: ApiResponseOptions<T>) => ({
  success: true,
  message,
  data,
});
