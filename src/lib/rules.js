export const STATUSES = ["OPEN", "IN_REVIEW", "APPROVED", "REJECTED", "COMPLETED"];
export const REASONS = ["DAMAGED", "WRONG_ITEM", "SIZE_ISSUE", "NOT_AS_DESCRIBED", "CHANGED_MIND"];
export const RESOLUTIONS = ["REFUND", "REPLACEMENT", "STORE_CREDIT"];

const TRANSITIONS = {
  OPEN: ["IN_REVIEW"],
  IN_REVIEW: ["APPROVED", "REJECTED"],
  APPROVED: ["COMPLETED"],
  REJECTED: [],
  COMPLETED: [],
};

const EDITABLE_STATUSES = ["OPEN", "IN_REVIEW"];
const REMOVABLE_STATUSES = ["OPEN", "REJECTED"];

export function nextStatuses(status) {
  return TRANSITIONS[status] ?? [];
}

export function canTransition(from, to) {
  return nextStatuses(from).includes(to);
}

export function isEditable(status) {
  return EDITABLE_STATUSES.includes(status);
}

export function isRemovable(status) {
  return REMOVABLE_STATUSES.includes(status);
}

export function resolutionProblem(resolution, refundAmount) {
  if (!resolution) {
    return "Approving needs a resolution: Refund, Replacement or Store Credit";
  }
  if (resolution === "REFUND" && !(refundAmount > 0)) {
    return "A refund needs an amount greater than zero";
  }
  if (resolution !== "REFUND" && refundAmount != null) {
    return "Only a refund can have a refund amount";
  }
  return null;
}