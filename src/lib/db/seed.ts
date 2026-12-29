import "dotenv/config";
import { hashPassword } from "@/lib/auth/password";
import { db } from "@/lib/db";
import {
  gigApplications,
  gigs,
  reviews,
  users,
  workerProfiles,
} from "@/lib/db/schema";
import { platformFeeCents } from "@/lib/config";

/**
 * Idempotent demo data: 1 admin, 2 buyers, 2 verified workers, and 3 gigs in
 * Pretoria / Klerksdorp. All passwords are for local development only.
 */
async function seed() {
  const existing = db.select().from(users).limit(1).all();
  if (existing.length > 0) {
    console.log("Database already contains users; skipping seed. Use npm run db:reset for a clean demo.");
    return;
  }
  const passwordHash = await hashPassword("Demo123!");
  const now = new Date();
  const userRows = [
    { id: "usr_admin", role: "ADMIN" as const, email: "admin@shiftsa.test", phone: "0820000000", fullName: "Platform Admin" },
    { id: "usr_buyer1", role: "BUYER" as const, email: "buyer1@shiftsa.test", phone: "0821111111", fullName: "Thandi Buyer" },
    { id: "usr_buyer2", role: "BUYER" as const, email: "buyer2@shiftsa.test", phone: "0822222222", fullName: "Sipho Buyer" },
    { id: "usr_worker1", role: "WORKER" as const, email: "worker1@shiftsa.test", phone: "0833333333", fullName: "Lerato Worker" },
    { id: "usr_worker2", role: "WORKER" as const, email: "worker2@shiftsa.test", phone: "0844444444", fullName: "Pieter Worker" },
  ];
  db.transaction((tx) => {
    for (const user of userRows) {
      tx.insert(users).values({ ...user, passwordHash }).run();
    }
    tx.insert(workerProfiles).values([
      {
        userId: "usr_worker1",
        suburb: "Menlo Park",
        city: "Pretoria",
        bio: "Event setup, chair layout, and reliable local help.",
        categories: JSON.stringify(["Event Setup & Helpers", "Moving & Logistics"]),
        idNumberLast4: "1234",
        verificationStatus: "VERIFIED",
        verificationNotes: "Demo ID approved",
        bankName: "Demo Bank",
        bankAccountNumber: "12345678",
        bankBranchCode: "123456",
        completedGigsCount: 12,
        avgRatingCents: 490,
      },
      {
        userId: "usr_worker2",
        suburb: "Klerksdorp",
        city: "Klerksdorp",
        bio: "Appliance repair and retail micro-shifts.",
        categories: JSON.stringify(["Appliance Repair", "Retail Micro-Shifts"]),
        idNumberLast4: "5678",
        verificationStatus: "VERIFIED",
        verificationNotes: "Demo ID approved",
        bankName: "Demo Bank",
        bankAccountNumber: "87654321",
        bankBranchCode: "654321",
        completedGigsCount: 8,
        avgRatingCents: 480,
      },
    ]).run();

    const openBudget = 25000;
    const openFee = platformFeeCents(openBudget);
    tx.insert(gigs).values({
      id: "gig_open_pretoria",
      buyerId: "usr_buyer1",
      title: "Set up chairs for a garden event",
      category: "Event Setup & Helpers",
      description: "Arrange 40 chairs and a small welcome table in the garden. Tools and chairs are provided on site.",
      suburb: "Menlo Park",
      address: "12 Example Street, Menlo Park, Pretoria",
      scheduledAt: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
      durationHours: 4,
      workerPayoutCents: openBudget,
      platformFeeCents: openFee,
      totalChargeCents: openBudget + openFee,
      completionPin: "2468",
      status: "OPEN",
    }).run();

    const pendingBudget = 18000;
    const pendingFee = platformFeeCents(pendingBudget);
    tx.insert(gigs).values({
      id: "gig_pending_klerksdorp",
      buyerId: "usr_buyer2",
      workerId: "usr_worker2",
      title: "Repair a washing machine",
      category: "Appliance Repair",
      description: "Inspect a washing machine that is not draining and provide a fixed-price repair quote.",
      suburb: "Klerksdorp Central",
      address: "45 Sample Road, Klerksdorp",
      scheduledAt: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000),
      durationHours: 2,
      workerPayoutCents: pendingBudget,
      platformFeeCents: pendingFee,
      totalChargeCents: pendingBudget + pendingFee,
      completionPin: "1357",
      status: "PENDING_PAYMENT",
    }).run();
    tx.insert(gigApplications).values({
      id: "app_pending_worker2",
      gigId: "gig_pending_klerksdorp",
      workerId: "usr_worker2",
      note: "I can arrive on time with the right tools.",
      status: "ACCEPTED",
    }).run();

    const completedBudget = 30000;
    const completedFee = platformFeeCents(completedBudget);
    tx.insert(gigs).values({
      id: "gig_completed_pretoria",
      buyerId: "usr_buyer1",
      workerId: "usr_worker1",
      title: "Help move office boxes",
      category: "Moving & Logistics",
      description: "Help carry and stack boxes from an office to a nearby storage unit.",
      suburb: "Hatfield",
      address: "8 Example Avenue, Hatfield, Pretoria",
      scheduledAt: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
      durationHours: 3,
      workerPayoutCents: completedBudget,
      platformFeeCents: completedFee,
      totalChargeCents: completedBudget + completedFee,
      completionPin: "9753",
      status: "COMPLETED",
    }).run();
    tx.insert(gigApplications).values({
      id: "app_completed_worker1",
      gigId: "gig_completed_pretoria",
      workerId: "usr_worker1",
      note: "Experienced with office moves.",
      status: "ACCEPTED",
    }).run();
    tx.insert(reviews).values({
      id: "rev_completed_worker1",
      gigId: "gig_completed_pretoria",
      reviewerId: "usr_buyer1",
      revieweeId: "usr_worker1",
      rating: 5,
      comment: "Careful, quick, and very reliable.",
    }).run();
  });
  console.log("Seeded 1 admin, 2 buyers, 2 verified workers, and 3 Pretoria/Klerksdorp gigs.");
  console.log("Demo login: admin@shiftsa.test / buyer1@shiftsa.test / worker1@shiftsa.test — password Demo123!");
}

seed().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
