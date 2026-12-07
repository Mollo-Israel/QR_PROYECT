/** Contrato unico de error de la API (el frontend depende de esta forma). */
export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}
