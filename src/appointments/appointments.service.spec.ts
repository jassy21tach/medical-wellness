import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import { AppointmentStatus } from "@prisma/client";
import { AppointmentsService } from "./appointments.service";
import type { PrismaService } from "../prisma/prisma.service";
import type { AuthenticatedUser } from "../common/decorators/current-user.decorator";

function makePrisma(overrides: Record<string, unknown> = {}) {
  const mockTx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn().mockResolvedValue([{ id: "e1" }]),
    client: { findUnique: jest.fn() },
    employee: { findUnique: jest.fn() },
    appointment: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
  const invoke = jest.fn(
    async (callback: (tx: typeof mockTx) => Promise<unknown>) =>
      callback(mockTx),
  );
  const prisma = {
    $transaction: invoke,
    ...mockTx,
    _mockTx: mockTx,
  } as unknown as PrismaService & { _mockTx: typeof mockTx };
  for (const [k, v] of Object.entries(overrides)) {
    (mockTx as any)[k] = v;
  }
  return { prisma, mockTx };
}

const CLIENT_ID = "550e8400-e29b-41d4-a716-446655440000";
const EMPLOYEE_ID = "550e8400-e29b-41d4-a716-446655440001";
const OTHER_EMPLOYEE_ID = "550e8400-e29b-41d4-a716-446655440002";
const CREATOR_ID = "550e8400-e29b-41d4-a716-446655440003";

type AppointmentPrismaMocks = {
  appointment: {
    findMany: jest.Mock;
    count: jest.Mock;
    findUnique: jest.Mock;
  };
};

const prismaMocks = (prisma: PrismaService): AppointmentPrismaMocks =>
  prisma as unknown as AppointmentPrismaMocks;

const reception: AuthenticatedUser = {
  sub: "reception-1",
  email: "reception@example.local",
  role: "RECEPTION",
};
const admin: AuthenticatedUser = {
  sub: "admin-1",
  email: "admin@example.local",
  role: "ADMIN",
};

describe("AppointmentsService", () => {
  const audit = { log: jest.fn().mockResolvedValue({}) };

  beforeEach(() => {
    audit.log.mockClear();
  });

  it("creates an appointment with valid client and active employee", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.client.findUnique.mockResolvedValue({ id: CLIENT_ID });
    mockTx.employee.findUnique.mockResolvedValue({
      id: EMPLOYEE_ID,
      active: true,
    });
    mockTx.appointment.findFirst.mockResolvedValue(null);
    mockTx.appointment.create.mockResolvedValue({
      id: "apt-1",
      clientId: CLIENT_ID,
      employeeId: EMPLOYEE_ID,
    });

    const service = new AppointmentsService(prisma, audit as never);
    const result = await service.create(
      {
        clientId: CLIENT_ID,
        employeeId: EMPLOYEE_ID,
        startAt: "2026-11-10T10:00:00.000Z",
        endAt: "2026-11-10T11:00:00.000Z",
        source: "PHONE",
      } as never,
      CREATOR_ID,
    );

    expect(result).toEqual({
      id: "apt-1",
      clientId: CLIENT_ID,
      employeeId: EMPLOYEE_ID,
    });
    expect(mockTx.appointment.create).toHaveBeenCalled();
    expect(mockTx.appointment.create.mock.calls[0][0].data.createdById).toBe(
      CREATOR_ID,
    );
  });

  it("rejects invalid date range (end <= start)", async () => {
    const { prisma } = makePrisma();
    const service = new AppointmentsService(prisma, audit as never);
    await expect(
      service.create(
        {
          clientId: CLIENT_ID,
          employeeId: EMPLOYEE_ID,
          startAt: "2026-11-10T11:00:00.000Z",
          endAt: "2026-11-10T10:00:00.000Z",
          source: "PHONE",
        } as never,
        CREATOR_ID,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("rejects unknown client", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.client.findUnique.mockResolvedValue(null);
    mockTx.employee.findUnique.mockResolvedValue({
      id: EMPLOYEE_ID,
      active: true,
    });
    const service = new AppointmentsService(prisma, audit as never);
    await expect(
      service.create(
        {
          clientId: CLIENT_ID,
          employeeId: EMPLOYEE_ID,
          startAt: "2026-11-10T10:00:00.000Z",
          endAt: "2026-11-10T11:00:00.000Z",
          source: "PHONE",
        } as never,
        CREATOR_ID,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("rejects unknown employee", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.client.findUnique.mockResolvedValue({ id: CLIENT_ID });
    mockTx.employee.findUnique.mockResolvedValue(null);
    const service = new AppointmentsService(prisma, audit as never);
    await expect(
      service.create(
        {
          clientId: CLIENT_ID,
          employeeId: EMPLOYEE_ID,
          startAt: "2026-11-10T10:00:00.000Z",
          endAt: "2026-11-10T11:00:00.000Z",
          source: "PHONE",
        } as never,
        CREATOR_ID,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("rejects inactive employee", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.client.findUnique.mockResolvedValue({ id: CLIENT_ID });
    mockTx.employee.findUnique.mockResolvedValue({
      id: EMPLOYEE_ID,
      active: false,
    });
    const service = new AppointmentsService(prisma, audit as never);
    await expect(
      service.create(
        {
          clientId: CLIENT_ID,
          employeeId: EMPLOYEE_ID,
          startAt: "2026-11-10T10:00:00.000Z",
          endAt: "2026-11-10T11:00:00.000Z",
          source: "PHONE",
        } as never,
        CREATOR_ID,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("rejects overlapping appointment for same employee", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.client.findUnique.mockResolvedValue({ id: CLIENT_ID });
    mockTx.employee.findUnique.mockResolvedValue({
      id: EMPLOYEE_ID,
      active: true,
    });
    mockTx.appointment.findFirst.mockResolvedValue({
      id: "apt-existing",
      startAt: new Date("2026-11-10T10:00:00Z"),
      endAt: new Date("2026-11-10T11:00:00Z"),
      status: "SCHEDULED",
    });
    const service = new AppointmentsService(prisma, audit as never);
    await expect(
      service.create(
        {
          clientId: CLIENT_ID,
          employeeId: EMPLOYEE_ID,
          startAt: "2026-11-10T10:30:00.000Z",
          endAt: "2026-11-10T11:30:00.000Z",
          source: "PHONE",
        } as never,
        CREATOR_ID,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(mockTx.appointment.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          employeeId: EMPLOYEE_ID,
          status: { not: AppointmentStatus.CANCELLED },
          startAt: { lt: new Date("2026-11-10T11:30:00.000Z") },
          endAt: { gt: new Date("2026-11-10T10:30:00.000Z") },
        }),
      }),
    );
  });

  it("allows back-to-back appointments (boundary is not overlap)", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.client.findUnique.mockResolvedValue({ id: CLIENT_ID });
    mockTx.employee.findUnique.mockResolvedValue({
      id: EMPLOYEE_ID,
      active: true,
    });
    mockTx.appointment.findFirst.mockResolvedValue(null);
    mockTx.appointment.create.mockResolvedValue({ id: "apt-2" });
    const service = new AppointmentsService(prisma, audit as never);
    const result = await service.create(
      {
        clientId: CLIENT_ID,
        employeeId: EMPLOYEE_ID,
        startAt: "2026-11-10T11:00:00.000Z",
        endAt: "2026-11-10T12:00:00.000Z",
        source: "PHONE",
      } as never,
      CREATOR_ID,
    );
    expect(result).toEqual({ id: "apt-2" });
  });

  it("does not treat different employee overlap as conflict", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.client.findUnique.mockResolvedValue({ id: CLIENT_ID });
    mockTx.employee.findUnique.mockResolvedValue({
      id: OTHER_EMPLOYEE_ID,
      active: true,
    });
    mockTx.appointment.findFirst.mockResolvedValue(null);
    mockTx.appointment.create.mockResolvedValue({ id: "apt-3" });
    const service = new AppointmentsService(prisma, audit as never);
    const result = await service.create(
      {
        clientId: CLIENT_ID,
        employeeId: OTHER_EMPLOYEE_ID,
        startAt: "2026-11-10T10:00:00.000Z",
        endAt: "2026-11-10T11:00:00.000Z",
        source: "PHONE",
      } as never,
      CREATOR_ID,
    );
    expect(result).toEqual({ id: "apt-3" });
    expect(mockTx.appointment.findFirst.mock.calls[0][0].where.employeeId).toBe(
      OTHER_EMPLOYEE_ID,
    );
  });

  it("cancels appointment and allows it to no longer block (cancel flow)", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.appointment.findUnique.mockResolvedValue({
      id: "apt-1",
      createdById: admin.sub,
      employeeId: EMPLOYEE_ID,
      status: AppointmentStatus.SCHEDULED,
      notes: null,
    });
    mockTx.appointment.update.mockResolvedValue({
      id: "apt-1",
      status: AppointmentStatus.CANCELLED,
    });
    const service = new AppointmentsService(prisma, audit as never);
    const result = await service.cancel("apt-1", "client unavailable", admin);
    expect(result.status).toBe(AppointmentStatus.CANCELLED);
    expect(mockTx.appointment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: AppointmentStatus.CANCELLED }),
      }),
    );
  });

  it("rejects double cancel", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.appointment.findUnique.mockResolvedValue({
      id: "apt-1",
      createdById: admin.sub,
      employeeId: EMPLOYEE_ID,
      status: AppointmentStatus.CANCELLED,
      notes: null,
    });
    const service = new AppointmentsService(prisma, audit as never);
    await expect(
      service.cancel("apt-1", undefined, admin),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("rejects cancelling a completed appointment", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.appointment.findUnique.mockResolvedValue({
      id: "apt-1",
      createdById: admin.sub,
      employeeId: EMPLOYEE_ID,
      status: AppointmentStatus.COMPLETED,
      notes: null,
    });
    const service = new AppointmentsService(prisma, audit as never);
    await expect(
      service.cancel("apt-1", undefined, admin),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("updates appointment time with overlap exclusion of self", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.appointment.findUnique.mockResolvedValue({
      id: "apt-1",
      clientId: CLIENT_ID,
      createdById: admin.sub,
      employeeId: EMPLOYEE_ID,
      startAt: new Date("2026-11-10T10:00:00Z"),
      endAt: new Date("2026-11-10T11:00:00Z"),
      status: AppointmentStatus.SCHEDULED,
    });
    mockTx.employee.findUnique.mockResolvedValue({
      id: EMPLOYEE_ID,
      active: true,
    });
    mockTx.appointment.findFirst.mockResolvedValue(null);
    mockTx.appointment.update.mockResolvedValue({
      id: "apt-1",
      startAt: new Date("2026-11-10T12:00:00Z"),
    });
    const service = new AppointmentsService(prisma, audit as never);
    const result = await service.update(
      "apt-1",
      {
        startAt: "2026-11-10T12:00:00.000Z",
        endAt: "2026-11-10T13:00:00.000Z",
      } as never,
      admin,
    );
    expect(result).toBeDefined();
    expect(mockTx.appointment.findFirst.mock.calls[0][0].where.id).toEqual({
      not: "apt-1",
    });
  });

  it("rejects update to CANCELLED via generic update (must use /cancel)", async () => {
    const { prisma } = makePrisma();
    const service = new AppointmentsService(prisma, audit as never);
    await expect(
      service.update("apt-1", { status: AppointmentStatus.CANCELLED } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("audits a successful appointment creation", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.client.findUnique.mockResolvedValue({ id: CLIENT_ID });
    mockTx.employee.findUnique.mockResolvedValue({
      id: EMPLOYEE_ID,
      active: true,
    });
    mockTx.appointment.findFirst.mockResolvedValue(null);
    mockTx.appointment.create.mockResolvedValue({
      id: "apt-audit",
      clientId: CLIENT_ID,
      employeeId: EMPLOYEE_ID,
      startAt: new Date("2026-11-10T10:00:00Z"),
      endAt: new Date("2026-11-10T11:00:00Z"),
      source: "PHONE",
      status: AppointmentStatus.SCHEDULED,
    });
    const service = new AppointmentsService(prisma, audit as never);

    await service.create(
      {
        clientId: CLIENT_ID,
        employeeId: EMPLOYEE_ID,
        startAt: "2026-11-10T10:00:00.000Z",
        endAt: "2026-11-10T11:00:00.000Z",
        source: "PHONE",
      } as never,
      reception.sub,
      reception,
    );

    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "appointment.create",
        outcome: "success",
        resourceId: "apt-audit",
      }),
    );
  });

  it("filters reception lists to owned appointments and strips notes", async () => {
    const { prisma } = makePrisma();
    const prismaAny = prismaMocks(prisma);
    prismaAny.appointment.findMany = jest
      .fn()
      .mockResolvedValue([
        { id: "apt-1", notes: "private note", createdById: reception.sub },
      ]);
    prismaAny.appointment.count = jest.fn().mockResolvedValue(1);
    const service = new AppointmentsService(prisma, audit as never);

    const result = await service.list(undefined, undefined, {}, reception);
    expect(prismaAny.appointment.findMany.mock.calls[0][0].where).toEqual({
      createdById: reception.sub,
    });
    expect(result.data).toHaveLength(1);
    expect(result.data[0]).not.toHaveProperty("notes");
  });

  it("keeps notes in admin appointment lists", async () => {
    const { prisma } = makePrisma();
    const prismaAny = prismaMocks(prisma);
    prismaAny.appointment.findMany = jest
      .fn()
      .mockResolvedValue([{ id: "apt-1", notes: "private note" }]);
    prismaAny.appointment.count = jest.fn().mockResolvedValue(1);
    const service = new AppointmentsService(prisma, audit as never);

    const result = await service.list(undefined, undefined, {}, admin);
    expect(prismaAny.appointment.findMany.mock.calls[0][0].where).toEqual({});
    expect(result.data[0]).toHaveProperty("notes", "private note");
  });

  it("hides another user's appointment from reception and logs the denial", async () => {
    const { prisma } = makePrisma();
    const prismaAny = prismaMocks(prisma);
    prismaAny.appointment.findUnique = jest.fn().mockResolvedValue({
      id: "apt-foreign",
      createdById: "another-user",
    });
    const service = new AppointmentsService(prisma, audit as never);

    await expect(
      service.findOne("apt-foreign", reception),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "appointment.read.denied",
        outcome: "denied",
        resourceId: "apt-foreign",
      }),
    );
  });

  it("lets admin read another user's appointment", async () => {
    const { prisma } = makePrisma();
    const prismaAny = prismaMocks(prisma);
    prismaAny.appointment.findUnique = jest.fn().mockResolvedValue({
      id: "apt-foreign",
      createdById: "another-user",
    });
    const service = new AppointmentsService(prisma, audit as never);
    await expect(service.findOne("apt-foreign", admin)).resolves.toEqual({
      id: "apt-foreign",
      createdById: "another-user",
    });
  });

  it("blocks reception from updating another user's appointment", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.appointment.findUnique.mockResolvedValue({
      id: "apt-foreign",
      createdById: "another-user",
      employeeId: EMPLOYEE_ID,
      status: AppointmentStatus.SCHEDULED,
    });
    const service = new AppointmentsService(prisma, audit as never);

    await expect(
      service.update("apt-foreign", { notes: "changed" } as never, reception),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(mockTx.appointment.update).not.toHaveBeenCalled();
  });

  it("blocks reception from cancelling another user's appointment", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.appointment.findUnique.mockResolvedValue({
      id: "apt-foreign",
      createdById: "another-user",
      employeeId: EMPLOYEE_ID,
      status: AppointmentStatus.SCHEDULED,
      notes: null,
    });
    const service = new AppointmentsService(prisma, audit as never);

    await expect(
      service.cancel("apt-foreign", "reason", reception),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(mockTx.appointment.update).not.toHaveBeenCalled();
  });

  it("locks the employee row even for metadata-only updates", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.appointment.findUnique.mockResolvedValue({
      id: "apt-1",
      createdById: admin.sub,
      clientId: CLIENT_ID,
      employeeId: EMPLOYEE_ID,
      startAt: new Date("2026-11-10T10:00:00Z"),
      endAt: new Date("2026-11-10T11:00:00Z"),
      status: AppointmentStatus.SCHEDULED,
    });
    mockTx.appointment.update.mockResolvedValue({ id: "apt-1" });
    const service = new AppointmentsService(prisma, audit as never);

    await service.update("apt-1", { notes: "only notes" } as never, admin);
    expect(mockTx.$queryRaw).toHaveBeenCalled();
    expect(mockTx.appointment.update).toHaveBeenCalled();
  });

  it("re-reads appointment status after taking the employee lock", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.appointment.findUnique
      .mockResolvedValueOnce({
        id: "apt-1",
        createdById: admin.sub,
        employeeId: EMPLOYEE_ID,
      })
      .mockResolvedValueOnce({
        id: "apt-1",
        createdById: admin.sub,
        clientId: CLIENT_ID,
        employeeId: EMPLOYEE_ID,
        startAt: new Date("2026-11-10T10:00:00Z"),
        endAt: new Date("2026-11-10T11:00:00Z"),
        status: AppointmentStatus.CANCELLED,
      });
    const service = new AppointmentsService(prisma, audit as never);

    await expect(
      service.update("apt-1", { notes: "late write" } as never, admin),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(mockTx.appointment.update).not.toHaveBeenCalled();
  });

  it("re-reads cancel state after taking the employee lock", async () => {
    const { prisma, mockTx } = makePrisma();
    mockTx.appointment.findUnique
      .mockResolvedValueOnce({
        id: "apt-1",
        createdById: admin.sub,
        employeeId: EMPLOYEE_ID,
      })
      .mockResolvedValueOnce({
        id: "apt-1",
        createdById: admin.sub,
        employeeId: EMPLOYEE_ID,
        status: AppointmentStatus.CANCELLED,
        notes: null,
      });
    const service = new AppointmentsService(prisma, audit as never);

    await expect(
      service.cancel("apt-1", undefined, admin),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(mockTx.appointment.update).not.toHaveBeenCalled();
  });
});
