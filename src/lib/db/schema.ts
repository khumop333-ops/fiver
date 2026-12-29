import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

/**
 * Single source of truth for the marketplace.
 *
 * Money is ALWAYS integer ZAR cents (R 250.00 === 25000). The escrow ledger is
 * insert-only: financial events are never updated or deleted. Checkout state
 * lives separately in paymentIntents so a pending intent can be confirmed
 * without mutating a historical ledger row.
 */

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    role: text("role", { enum: ["BUYER", "WORKER", "ADMIN"] })
      .notNull()
      .default("BUYER"),
    email: text("email").notNull(),
    phone: text("phone"),
    fullName: text("full_name").notNull(),
    passwordHash: text("password_hash").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => ({
    emailUnique: uniqueIndex("users_email_unique").on(table.email),
  }),
);

export const workerProfiles = sqliteTable(
  "workerProfiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    suburb: text("suburb"),
    city: text("city"),
    bio: text("bio"),
    /** JSON-encoded string array of category labels. */
    categories: text("categories"),
    idNumberLast4: text("id_number_last4"),
    idDocUrl: text("id_doc_url"),
    profilePhotoUrl: text("profile_photo_url"),
    verificationStatus: text("verification_status", {
      enum: ["PENDING", "VERIFIED", "REJECTED"],
    })
      .notNull()
      .default("PENDING"),
    verificationNotes: text("verification_notes"),
    bankName: text("bank_name"),
    bankAccountNumber: text("bank_account_number"),
    bankBranchCode: text("bank_branch_code"),
    completedGigsCount: integer("completed_gigs_count").notNull().default(0),
    /** Average rating * 100 (e.g. 4.9 -> 490). Null when no reviews yet. */
    avgRatingCents: integer("avg_rating_cents"),
    /** Available wallet balance in cents (released, not yet paid out). */
    walletBalanceCents: integer("wallet_balance_cents").notNull().default(0),
    /** Worker payout still held in funded escrows. */
    pendingEscrowCents: integer("pending_escrow_cents").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => ({
    verificationIdx: index("worker_profiles_verification_idx").on(
      table.verificationStatus,
    ),
  }),
);

export const gigs = sqliteTable(
  "gigs",
  {
    id: text("id").primaryKey(),
    buyerId: text("buyer_id")
      .notNull()
      .references(() => users.id),
    workerId: text("worker_id").references(() => users.id),
    title: text("title").notNull(),
    category: text("category").notNull(),
    description: text("description").notNull(),
    suburb: text("suburb").notNull(),
    /** Hidden from every public/worker view until escrow is funded. */
    address: text("address"),
    scheduledAt: integer("scheduled_at", { mode: "timestamp_ms" }),
    durationHours: integer("duration_hours").notNull(),
    workerPayoutCents: integer("worker_payout_cents").notNull(),
    platformFeeCents: integer("platform_fee_cents").notNull(),
    totalChargeCents: integer("total_charge_cents").notNull(),
    completionPin: text("completion_pin").notNull(),
    proofPhotoUrl: text("proof_photo_url"),
    status: text("status", {
      enum: [
        "OPEN",
        "PENDING_PAYMENT",
        "FUNDED_ESCROW",
        "IN_PROGRESS",
        "COMPLETED",
        "DISPUTED",
        "CANCELLED",
      ],
    })
      .notNull()
      .default("OPEN"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => ({
    statusIdx: index("gigs_status_idx").on(table.status),
    buyerIdx: index("gigs_buyer_idx").on(table.buyerId),
    workerIdx: index("gigs_worker_idx").on(table.workerId),
    categoryIdx: index("gigs_category_idx").on(table.category, table.suburb),
  }),
);

export const gigApplications = sqliteTable(
  "gigApplications",
  {
    id: text("id").primaryKey(),
    gigId: text("gig_id")
      .notNull()
      .references(() => gigs.id, { onDelete: "cascade" }),
    workerId: text("worker_id")
      .notNull()
      .references(() => users.id),
    note: text("note"),
    status: text("status", {
      enum: ["PENDING", "ACCEPTED", "DECLINED"],
    })
      .notNull()
      .default("PENDING"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => ({
    gigIdx: index("gig_applications_gig_idx").on(table.gigId),
    workerIdx: index("gig_applications_worker_idx").on(table.workerId),
    workerUnique: uniqueIndex("gig_applications_gig_worker_unique").on(
      table.gigId,
      table.workerId,
    ),
  }),
);

/**
 * Append-only financial event ledger. Each row is immutable. Related rows
 * (for example ESCROW_RELEASE and PLATFORM_FEE) form the double-entry settlement
 * of a deposit. `paystackReference` is UNIQUE so retries cannot double-credit.
 */
export const escrowTransactions = sqliteTable(
  "escrowTransactions",
  {
    id: text("id").primaryKey(),
    gigId: text("gig_id").references(() => gigs.id, { onDelete: "set null" }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    type: text("type", {
      enum: [
        "PAYSTACK_DEPOSIT",
        "ESCROW_RELEASE",
        "PLATFORM_FEE",
        "PAYOUT_REQUEST",
        "PAYOUT_COMPLETED",
        "REFUND",
      ],
    }).notNull(),
    amountCents: integer("amount_cents").notNull(),
    paystackReference: text("paystack_reference"),
    status: text("status", {
      enum: ["PENDING", "CONFIRMED", "FAILED"],
    })
      .notNull()
      .default("CONFIRMED"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => ({
    referenceUnique: uniqueIndex("escrow_transactions_reference_unique").on(
      table.paystackReference,
    ),
    gigIdx: index("escrow_transactions_gig_idx").on(table.gigId),
    typeIdx: index("escrow_transactions_type_idx").on(table.type),
  }),
);

/** Mutable checkout state, deliberately separate from the append-only ledger. */
export const paymentIntents = sqliteTable(
  "paymentIntents",
  {
    id: text("id").primaryKey(),
    gigId: text("gig_id")
      .notNull()
      .references(() => gigs.id, { onDelete: "cascade" }),
    buyerId: text("buyer_id")
      .notNull()
      .references(() => users.id),
    reference: text("reference").notNull(),
    amountCents: integer("amount_cents").notNull(),
    status: text("status", {
      enum: ["PENDING", "CONFIRMED", "FAILED", "CANCELLED"],
    })
      .notNull()
      .default("PENDING"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => ({
    referenceUnique: uniqueIndex("payment_intents_reference_unique").on(
      table.reference,
    ),
    gigIdx: index("payment_intents_gig_idx").on(table.gigId),
  }),
);

export const reviews = sqliteTable(
  "reviews",
  {
    id: text("id").primaryKey(),
    gigId: text("gig_id")
      .notNull()
      .references(() => gigs.id, { onDelete: "cascade" }),
    reviewerId: text("reviewer_id")
      .notNull()
      .references(() => users.id),
    revieweeId: text("reviewee_id")
      .notNull()
      .references(() => users.id),
    rating: integer("rating").notNull(),
    comment: text("comment"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => ({
    gigUnique: uniqueIndex("reviews_gig_unique").on(table.gigId),
    revieweeIdx: index("reviews_reviewee_idx").on(table.revieweeId),
  }),
);

/** Worker EFT withdrawal requests. */
export const payouts = sqliteTable(
  "payouts",
  {
    id: text("id").primaryKey(),
    workerId: text("worker_id")
      .notNull()
      .references(() => users.id),
    amountCents: integer("amount_cents").notNull(),
    status: text("status", { enum: ["PENDING", "PAID", "REJECTED"] })
      .notNull()
      .default("PENDING"),
    eftReference: text("eft_reference"),
    paidAt: integer("paid_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => ({
    statusIdx: index("payouts_status_idx").on(table.status),
    workerIdx: index("payouts_worker_idx").on(table.workerId),
  }),
);

/** Private uploaded documents/photos. Files live outside the public folder. */
export const uploads = sqliteTable(
  "uploads",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    gigId: text("gig_id").references(() => gigs.id, { onDelete: "cascade" }),
    kind: text("kind", {
      enum: ["ID_DOC", "PROFILE_PHOTO", "PROOF_PHOTO"],
    }).notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    storageName: text("storage_name").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => ({
    ownerIdx: index("uploads_owner_idx").on(table.ownerId),
    gigIdx: index("uploads_gig_idx").on(table.gigId),
    storageUnique: uniqueIndex("uploads_storage_unique").on(table.storageName),
  }),
);

/** Private deal-room messages, visible only to participants/admin after funding. */
export const gigMessages = sqliteTable(
  "gigMessages",
  {
    id: text("id").primaryKey(),
    gigId: text("gig_id")
      .notNull()
      .references(() => gigs.id, { onDelete: "cascade" }),
    senderId: text("sender_id")
      .notNull()
      .references(() => users.id),
    body: text("body").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => ({
    gigIdx: index("gig_messages_gig_idx").on(table.gigId),
  }),
);

export const schema = {
  users,
  workerProfiles,
  gigs,
  gigApplications,
  escrowTransactions,
  paymentIntents,
  reviews,
  payouts,
  uploads,
  gigMessages,
};
