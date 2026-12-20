/**
 * Application errors.
 *
 * Every error the client sees is one of these, serialised by the global error
 * handler as `{ error: { code, message, details? } }`. Anything else becomes a
 * generic 500 and is logged server-side.
 */

export interface ErrorDetails {
  [key: string]: unknown;
}

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: ErrorDetails;

  constructor(statusCode: number, code: string, message: string, details?: ErrorDetails) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    if (details) this.details = details;
  }
}

export const badRequest = (message: string, details?: ErrorDetails): AppError =>
  new AppError(400, 'bad_request', message, details);

export const validationError = (issues: { path: string; message: string }[]): AppError =>
  new AppError(400, 'validation_error', 'Dados inválidos.', { issues });

export const unauthorized = (message = 'Autenticação necessária.', code = 'unauthorized'): AppError =>
  new AppError(401, code, message);

export const forbidden = (message = 'Acesso negado.'): AppError => new AppError(403, 'forbidden', message);

export const notFound = (resource = 'Recurso'): AppError =>
  new AppError(404, 'not_found', `${resource} não encontrado.`);

export const conflict = (code: string, message: string, details?: ErrorDetails): AppError =>
  new AppError(409, code, message, details);

export const unprocessable = (code: string, message: string, details?: ErrorDetails): AppError =>
  new AppError(422, code, message, details);

export const tooManyRequests = (
  message = 'Muitas requisições. Tente novamente em instantes.',
  details?: ErrorDetails,
): AppError => new AppError(429, 'rate_limited', message, details);

export const upstreamError = (message: string, details?: ErrorDetails): AppError =>
  new AppError(502, 'upstream_error', message, details);

export const serviceUnavailable = (code: string, message: string, details?: ErrorDetails): AppError =>
  new AppError(503, code, message, details);
