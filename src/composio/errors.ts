export class ComposioError extends Error {
  override name = "ComposioError";
}

export class CellError extends ComposioError {
  override name = "CellError";
}

export async function fromService<Result>(call: Promise<Result>): Promise<Result> {
  try {
    return await call;
  } catch (error) {
    if (error instanceof ComposioError) {
      throw error;
    }
    throw new ComposioError(error instanceof Error ? error.message : String(error), { cause: error });
  }
}
