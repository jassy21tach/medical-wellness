import { BadRequestException, ValidationPipe } from "@nestjs/common";
import { ListAppointmentsQueryDto } from "./list-appointments-query.dto";

function makePipe() {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: { enableImplicitConversion: true },
  });
}

describe("ListAppointmentsQueryDto", () => {
  it("converts pagination and keeps valid status", async () => {
    const result = (await makePipe().transform(
      { page: "2", limit: "10", status: "SCHEDULED" },
      { type: "query", metatype: ListAppointmentsQueryDto },
    )) as ListAppointmentsQueryDto;

    expect(result).toMatchObject({ page: 2, limit: 10, status: "SCHEDULED" });
  });

  it("rejects invalid status before it reaches Prisma", async () => {
    await expect(
      makePipe().transform(
        { status: "NOT_A_STATUS" },
        { type: "query", metatype: ListAppointmentsQueryDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
