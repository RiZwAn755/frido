import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DAY = 24 * 60 * 60 * 1000;

const customers = [
  { name: "Aarav Mehta", email: "aarav.mehta@example.com", phone: "+91 98200 11234" },
  { name: "Priya Nair", email: "priya.nair@example.com", phone: "+91 98450 22871" },
  { name: "Rohan Gupta", email: "rohan.gupta@example.com", phone: null },
  { name: "Sneha Iyer", email: "sneha.iyer@example.com", phone: "+91 99000 31456" },
  { name: "Kabir Singh", email: "kabir.singh@example.com", phone: "+91 98111 40987" },
  { name: "Ananya Rao", email: "ananya.rao@example.com", phone: null },
  { name: "Vikram Joshi", email: "vikram.joshi@example.com", phone: "+91 97690 55210" },
  { name: "Meera Kapoor", email: "meera.kapoor@example.com", phone: "+91 98330 61742" },
  { name: "Arjun Reddy", email: "arjun.reddy@example.com", phone: "+91 90000 72318" },
  { name: "Isha Banerjee", email: "isha.banerjee@example.com", phone: null },
  { name: "Dev Malhotra", email: "dev.malhotra@example.com", phone: "+91 98765 83094" },
  { name: "Zoya Khan", email: "zoya.khan@example.com", phone: "+91 99870 94561" },
];

const products = [
  { sku: "BAG-TOTE-01", name: "Canvas Tote Bag", price: 899 },
  { sku: "SHOE-RUN-42", name: "Running Shoes (UK 8)", price: 3499 },
  { sku: "TSHIRT-M-BLK", name: "Cotton T-Shirt, Black, M", price: 599 },
  { sku: "BOTTLE-750", name: "Steel Water Bottle 750ml", price: 749 },
  { sku: "CUSHION-SEAT", name: "Memory Foam Seat Cushion", price: 1999 },
  { sku: "JACKET-L-NVY", name: "Rain Jacket, Navy, L", price: 2799 },
  { sku: "SOCKS-3PK", name: "Ankle Socks (3 pack)", price: 399 },
  { sku: "PILLOW-CERV", name: "Cervical Pillow", price: 1599 },
];

const REASONS = ["DAMAGED", "WRONG_ITEM", "SIZE_ISSUE", "NOT_AS_DESCRIBED", "CHANGED_MIND"];
const STATUS_PLAN = ["OPEN", "IN_REVIEW", "APPROVED", "COMPLETED", "REJECTED", "OPEN", "IN_REVIEW"];
const RESOLUTIONS = ["REFUND", "REPLACEMENT", "STORE_CREDIT"];

const NOTES_BY_STATUS = {
  OPEN: ["Customer called to ask about the pickup date."],
  IN_REVIEW: ["Asked the customer for photos of the item.", "Photos received, checking with the warehouse."],
  APPROVED: ["Photos confirm the issue.", "Approved, pickup scheduled with courier."],
  COMPLETED: ["Item received at warehouse.", "Closed after resolution was processed."],
  REJECTED: ["Item was used and is outside the return window.", "Customer informed by email."],
};

function buildRequest(i, total) {
  const customer = customers[i % customers.length];
  const product = products[(i * 3) % products.length];
  const status = STATUS_PLAN[i % STATUS_PLAN.length];
  const quantity = (i % 3) + 1;
  const createdAt = new Date(Date.now() - (total - i) * DAY * 1.2);

  const request = {
    customerName: customer.name,
    customerEmail: customer.email,
    customerPhone: customer.phone,
    orderNumber: `ORD-${10240 + i}`,
    itemSku: product.sku,
    itemName: product.name,
    quantity,
    reason: REASONS[i % REASONS.length],
    status,
    createdAt,
  };

  if (status === "APPROVED" || status === "COMPLETED") {
    request.resolution = RESOLUTIONS[i % RESOLUTIONS.length];
    if (request.resolution === "REFUND") request.refundAmount = product.price * quantity;
  }

  if (i % 3 !== 1) {
    request.notes = {
      create: NOTES_BY_STATUS[status].map((body, n) => ({
        body,
        createdAt: new Date(createdAt.getTime() + (n + 1) * 3 * 60 * 60 * 1000),
      })),
    };
  }

  return request;
}

async function reset() {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "notes", "return_requests" RESTART IDENTITY CASCADE');
  await prisma.$executeRawUnsafe('ALTER SEQUENCE "return_reference_seq" RESTART WITH 1');
}

async function main() {
  await reset();

  const total = 34;
  for (let i = 0; i < total; i++) {
    await prisma.returnRequest.create({ data: buildRequest(i, total) });
  }

  // same order + item as an already completed request, allowed because the first one is closed
  const completed = await prisma.returnRequest.findFirst({ where: { status: "COMPLETED" } });
  await prisma.returnRequest.create({
    data: {
      customerName: completed.customerName,
      customerEmail: completed.customerEmail,
      customerPhone: completed.customerPhone,
      orderNumber: completed.orderNumber,
      itemSku: completed.itemSku,
      itemName: completed.itemName,
      quantity: 1,
      reason: "DAMAGED",
      notes: { create: [{ body: `Second return for this item, the earlier one (${completed.reference}) is closed.` }] },
    },
  });

  await prisma.returnRequest.create({
    data: {
      customerName: "Test Duplicate",
      customerEmail: "removed@example.com",
      orderNumber: "ORD-99999",
      itemSku: "SOCKS-3PK",
      itemName: "Ankle Socks (3 pack)",
      quantity: 1,
      reason: "CHANGED_MIND",
      deletedAt: new Date(),
      notes: { create: [{ body: "Raised by mistake, removed from the desk." }] },
    },
  });

  const counts = await prisma.returnRequest.groupBy({
    by: ["status"],
    where: { deletedAt: null },
    _count: true,
  });
  console.log("Seeded return requests:");
  for (const row of counts) console.log(`  ${row.status}: ${row._count}`);
  console.log(`  notes: ${await prisma.note.count()}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
