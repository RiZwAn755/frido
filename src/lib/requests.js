import { prisma } from "./db";
import { ApiError, notFound } from "./errors";
import { STATUS_LABELS } from "./labels";
import { canTransition, isEditable, isRemovable, nextStatuses, resolutionProblem } from "./rules";

const CLOSED_STATUSES = ["REJECTED", "COMPLETED"];
const SEARCH_FIELDS = ["reference", "customerName", "customerEmail", "orderNumber"];

async function findActive(reference) {
  const request = await prisma.returnRequest.findFirst({
    where: { reference, deletedAt: null },
  });
  if (!request) throw notFound();
  return request;
}

async function updateIfUnchanged(current, data) {
  const { count } = await prisma.returnRequest.updateMany({
    where: { id: current.id, status: current.status, deletedAt: null },
    data,
  });
  if (count === 0) {
    throw new ApiError(409, "STALE_REQUEST", "This request was changed by someone else. Reload and try again");
  }
}

export async function listRequests({ q, status, reason, sort, order, page, pageSize }) {
  const where = { deletedAt: null };
  if (status) where.status = status;
  if (reason) where.reason = reason;
  if (q) {
    where.OR = SEARCH_FIELDS.map((field) => ({
      [field]: { contains: q, mode: "insensitive" },
    }));
  }

  const [items, total] = await prisma.$transaction([
    prisma.returnRequest.findMany({
      where,
      orderBy: [{ [sort]: order }, { id: order }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.returnRequest.count({ where }),
  ]);

  return {
    items,
    pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  };
}

export async function getRequest(reference) {
  const request = await prisma.returnRequest.findFirst({
    where: { reference, deletedAt: null },
    include: { notes: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] } },
  });
  if (!request) throw notFound();
  return request;
}

export async function createRequest(data) {
  const live = await prisma.returnRequest.findFirst({
    where: {
      orderNumber: data.orderNumber,
      itemSku: data.itemSku,
      status: { notIn: CLOSED_STATUSES },
      deletedAt: null,
    },
    select: { reference: true },
  });

  if (live) {
    throw new ApiError(
      409,
      "DUPLICATE_LIVE_REQUEST",
      `${data.itemSku} on order ${data.orderNumber} already has a live request (${live.reference})`,
      { existingReference: live.reference }
    );
  }

  return prisma.returnRequest.create({ data });
}

export async function updateRequest(reference, changes) {
  const current = await findActive(reference);

  if (!isEditable(current.status)) {
    throw new ApiError(
      409,
      "REQUEST_LOCKED",
      `This request is ${STATUS_LABELS[current.status]}, so its details can no longer be edited`
    );
  }

  await updateIfUnchanged(current, changes);
  return getRequest(reference);
}

export async function transitionRequest(reference, { to, resolution, refundAmount }) {
  const current = await findActive(reference);

  if (!canTransition(current.status, to)) {
    const allowed = nextStatuses(current.status);
    const from = STATUS_LABELS[current.status];
    const message = allowed.length
      ? `Cannot move a request from ${from} to ${STATUS_LABELS[to]}`
      : `${from} is a final status, the request cannot move any further`;
    throw new ApiError(409, "INVALID_TRANSITION", message, { from: current.status, to, allowed });
  }

  const data = { status: to };

  if (to === "APPROVED") {
    const problem = resolutionProblem(resolution, refundAmount);
    if (problem) throw new ApiError(422, "INVALID_RESOLUTION", problem);
    data.resolution = resolution;
    data.refundAmount = resolution === "REFUND" ? refundAmount : null;
  } else if (resolution != null || refundAmount != null) {
    throw new ApiError(422, "INVALID_RESOLUTION", "A resolution can only be set when approving");
  }

  await updateIfUnchanged(current, data);
  return getRequest(reference);
}

export async function removeRequest(reference) {
  const current = await findActive(reference);

  if (!isRemovable(current.status)) {
    throw new ApiError(
      409,
      "CANNOT_REMOVE",
      `Only Open or Rejected requests can be removed, this one is ${STATUS_LABELS[current.status]}`
    );
  }

  await updateIfUnchanged(current, { deletedAt: new Date() });
}

export async function addNote(reference, body) {
  const current = await findActive(reference);
  return prisma.note.create({ data: { requestId: current.id, body } });
}