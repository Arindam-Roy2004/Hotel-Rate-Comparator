export type ApiIssue = { path: string; message: string };

class ApiError extends Error {
  statusCode: number;
  issues?: ApiIssue[];

  constructor(statusCode: number, message: string, issues?: ApiIssue[]) {
    super(message);
    this.statusCode = statusCode;
    this.issues = issues;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = "Bad request", issues?: ApiIssue[]) {
    return new ApiError(400, message, issues);
  }

  // Non-standard but widely understood (nginx): the client went away before we answered.
  static clientClosed(message = "Client closed the request") {
    return new ApiError(499, message);
  }

  static badGateway(message = "Bad gateway") {
    return new ApiError(502, message);
  }

  static unavailable(message = "Service unavailable") {
    return new ApiError(503, message);
  }

  static gatewayTimeout(message = "Gateway timeout") {
    return new ApiError(504, message);
  }
}

export default ApiError;
