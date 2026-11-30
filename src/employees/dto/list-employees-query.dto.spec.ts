import { BadRequestException, ValidationPipe } from "@nestjs/common";
import { ListEmployeesQueryDto } from "./list-employees-query.dto";

function makePipe() {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: { enableImplicitConversion: true },
  });
}

describe("ListEmployeesQueryDto", () => {
  it("converts pagination and validates active", async () => {
    const result = (await makePipe().transform(
      { page: "1", limit: "5", active: "true", search: "Sara" },
      { type: "query", metatype: ListEmployeesQueryDto },
    )) as ListEmployeesQueryDto;

    expect(result).toMatchObject({
      page: 1,
      limit: 5,
      active: "true",
      search: "Sara",
    });
  });

  it("rejects invalid active and out-of-range limit", async () => {
    await expect(
      makePipe().transform(
        { active: "maybe" },
        { type: "query", metatype: ListEmployeesQueryDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      makePipe().transform(
        { limit: "1000" },
        { type: "query", metatype: ListEmployeesQueryDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
