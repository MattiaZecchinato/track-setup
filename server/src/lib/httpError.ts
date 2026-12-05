// Il gestore d'errori di index.ts manda al client il messaggio degli errori con statusCode < 500
export class HttpError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}
