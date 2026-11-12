export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const badRequest = (msg: string, details?: unknown) =>
  new HttpError(400, msg, "bad_request", details);
export const unauthorized = (msg = "Not signed in") => new HttpError(401, msg, "unauthorized");
export const forbidden = (msg = "You do not have permission for this action", code = "forbidden") =>
  new HttpError(403, msg, code);
export const notFound = (msg = "Not found") => new HttpError(404, msg, "not_found");
export const conflict = (msg: string, code = "conflict", details?: unknown) =>
  new HttpError(409, msg, code, details);
