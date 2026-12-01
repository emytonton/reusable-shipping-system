import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/app-error';

export interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

function body(code: string, message: string, details?: unknown): ErrorResponseBody {
  return { error: { code, message, ...(details === undefined ? {} : { details }) } };
}

/** Converte erros em respostas JSON com o mesmo formato em todas as rotas. */
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
    res.status(400).json(body('INVALID_REQUEST', 'Dados da requisição inválidos', details));
    return;
  }

  // JSON malformado no corpo (erro do express.json)
  if (error?.type === 'entity.parse.failed') {
    res.status(400).json(body('INVALID_JSON', 'O corpo da requisição não é um JSON válido'));
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json(body(error.code, error.message, error.details));
    return;
  }

  console.error(error);
  res.status(500).json(body('INTERNAL_ERROR', 'Erro interno do servidor'));
};
