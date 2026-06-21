/** Domain/HTTP error with a stable machine-readable code. */
export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public httpStatus = 400,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const Errors = {
  notFound: (message = '资源不存在', details?: unknown) =>
    new AppError('NOT_FOUND', message, 404, details),
  validation: (message = '参数校验失败', details?: unknown) =>
    new AppError('VALIDATION_ERROR', message, 422, details),
  conflict: (message = '资源冲突', details?: unknown) =>
    new AppError('CONFLICT', message, 409, details),
  unauthorized: (message = '未授权') => new AppError('UNAUTHORIZED', message, 401),
  forbidden: (message = '无权限') => new AppError('FORBIDDEN', message, 403),
  invalidState: (message: string, details?: unknown) =>
    new AppError('INVALID_STATE', message, 409, details),
  rateLimited: (retryAfter: number) =>
    new AppError('RATE_LIMITED', '请求过于频繁，请稍后再试', 429, { retryAfter }),
  payloadTooLarge: (maxBytes: number) =>
    new AppError('PAYLOAD_TOO_LARGE', '请求体过大', 413, { maxBytes }),
  inventoryNotEnough: (productId: string, available: number, required: number) =>
    new AppError('INVENTORY_NOT_ENOUGH', '库存不足', 409, { productId, available, required }),
  internal: (message = '服务器内部错误', details?: unknown) =>
    new AppError('INTERNAL_ERROR', message, 500, details),
};
