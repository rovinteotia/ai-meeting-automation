export class GraphAuthError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "GraphAuthError";
    this.status = status;
  }
}

export class GraphApiError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly requestId?: string;
  public readonly retryable: boolean;

  constructor(
    status: number,
    message: string,
    options?: {
      code?: string;
      requestId?: string;
      retryable?: boolean;
    }
  ) {
    super(message);
    this.name = "GraphApiError";
    this.status = status;
    this.code = options?.code;
    this.requestId = options?.requestId;
    this.retryable = options?.retryable ?? (status === 429 || status === 503);
  }
}

export interface GraphApiFailureDetails {
  status: number;
  context: string;
  message: string;
  code?: string;
  requestId?: string;
  rawBody?: string;
}
