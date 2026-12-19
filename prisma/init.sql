-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('student', 'owner', 'admin');

-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('active', 'pending', 'suspended');

-- CreateEnum
CREATE TYPE "AccommodationType" AS ENUM ('pg', 'hostel', 'private_room', 'shared_room');

-- CreateEnum
CREATE TYPE "GenderPreference" AS ENUM ('boys', 'girls', 'unisex');

-- CreateEnum
CREATE TYPE "AvailabilityStatus" AS ENUM ('available', 'limited', 'full');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('verified', 'pending', 'changes_requested', 'rejected');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('active', 'paused', 'full', 'draft', 'suspended');

-- CreateEnum
CREATE TYPE "EnquiryStatus" AS ENUM ('sent', 'viewed', 'contacted', 'closed');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('open', 'investigating', 'resolved', 'dismissed');

-- CreateEnum
CREATE TYPE "AnalyticsEventType" AS ENUM ('PROPERTY_VIEW', 'PROPERTY_SAVE', 'ENQUIRY_SENT', 'PHONE_CLICK', 'WHATSAPP_CLICK', 'DIRECTIONS_CLICK', 'IMAGE_VIEW');

-- CreateEnum
CREATE TYPE "NotificationKind" AS ENUM ('availability_alert', 'enquiry', 'verification', 'review', 'system');

-- CreateTable
CREATE TABLE "locations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT 'Coimbatore',
    "pincode" TEXT NOT NULL,
    "place_id" TEXT,
    "lat" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lng" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "landmarks" TEXT[],
    "description" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "colleges" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "short_name" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "aliases" TEXT[],

    CONSTRAINT "colleges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "owners" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "masked_phone" TEXT NOT NULL,
    "whatsapp_ref" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "member_since" TIMESTAMPTZ(3) NOT NULL,
    "response_time_label" TEXT NOT NULL,
    "response_rate_percent" INTEGER NOT NULL DEFAULT 90,
    "status" "AccountStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "owners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "students" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "college_id" TEXT,
    "preferred_area" TEXT,
    "gender" "GenderPreference",
    "budget_min" INTEGER,
    "budget_max" INTEGER,
    "preferred_sharing" INTEGER,
    "required_facilities" TEXT[],
    "food_required" BOOLEAN,
    "move_in_month" TEXT,
    "enquiries_count" INTEGER NOT NULL DEFAULT 0,
    "status" "AccountStatus" NOT NULL DEFAULT 'active',
    "joined_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "students_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "properties" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "AccommodationType" NOT NULL,
    "gender" "GenderPreference" NOT NULL,
    "description" TEXT NOT NULL,
    "highlights" TEXT[],
    "house_rules" TEXT[],
    "notice_period_days" INTEGER NOT NULL DEFAULT 30,
    "address" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT 'Coimbatore',
    "state" TEXT NOT NULL DEFAULT 'Tamil Nadu',
    "pincode" TEXT NOT NULL,
    "place_id" TEXT,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "location_id" TEXT,
    "facilities" TEXT[],
    "total_beds" INTEGER NOT NULL DEFAULT 0,
    "available_beds" INTEGER NOT NULL DEFAULT 0,
    "availability_status" "AvailabilityStatus" NOT NULL DEFAULT 'available',
    "availability_updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "availability_updated_by" TEXT NOT NULL DEFAULT 'owner',
    "owner_id" TEXT NOT NULL,
    "verification_status" "VerificationStatus" NOT NULL DEFAULT 'pending',
    "verification_note" TEXT,
    "listing_status" "ListingStatus" NOT NULL DEFAULT 'active',
    "is_new" BOOLEAN NOT NULL DEFAULT false,
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "views_count" INTEGER NOT NULL DEFAULT 0,
    "saves_count" INTEGER NOT NULL DEFAULT 0,
    "enquiries_count" INTEGER NOT NULL DEFAULT 0,
    "contact_clicks_count" INTEGER NOT NULL DEFAULT 0,
    "whatsapp_clicks_count" INTEGER NOT NULL DEFAULT 0,
    "phone_clicks_count" INTEGER NOT NULL DEFAULT 0,
    "directions_clicks_count" INTEGER NOT NULL DEFAULT 0,
    "rating" DECIMAL(3,1),
    "reviews_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "properties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rooms" (
    "id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sharing" INTEGER NOT NULL,
    "monthly_rent" INTEGER NOT NULL,
    "deposit" INTEGER NOT NULL,
    "total_beds" INTEGER NOT NULL,
    "available_beds" INTEGER NOT NULL,
    "attached_bathroom" BOOLEAN NOT NULL DEFAULT false,
    "ac" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "property_images" (
    "id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "alt" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "property_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "property_college_distances" (
    "id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "college_id" TEXT NOT NULL,
    "distance_km" DECIMAL(5,2) NOT NULL,

    CONSTRAINT "property_college_distances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "student_name" TEXT NOT NULL,
    "college" TEXT NOT NULL,
    "rating" DECIMAL(3,1) NOT NULL,
    "comment" TEXT NOT NULL,
    "room_context" TEXT,
    "stayed_duration" TEXT NOT NULL,
    "owner_reply" TEXT,
    "owner_replied_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enquiries" (
    "id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "property_name" TEXT NOT NULL,
    "property_area" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "student_name" TEXT NOT NULL,
    "student_email" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "room_type_label" TEXT NOT NULL,
    "preferred_move_in_date" DATE NOT NULL,
    "message" TEXT NOT NULL,
    "status" "EnquiryStatus" NOT NULL DEFAULT 'sent',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "enquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enquiry_timeline" (
    "id" TEXT NOT NULL,
    "enquiry_id" TEXT NOT NULL,
    "status" "EnquiryStatus" NOT NULL,
    "note" TEXT NOT NULL,
    "timestamp" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "enquiry_timeline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_properties" (
    "id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_properties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "availability_updates" (
    "id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "previous_beds" INTEGER NOT NULL,
    "new_beds" INTEGER NOT NULL,
    "updated_by" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "availability_updates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "property_analytics_events" (
    "id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "type" "AnalyticsEventType" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "property_analytics_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listing_reports" (
    "id" TEXT NOT NULL,
    "property_id" TEXT NOT NULL,
    "property_name" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "reported_by" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "status" "ReportStatus" NOT NULL DEFAULT 'open',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "listing_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "kind" "NotificationKind" NOT NULL DEFAULT 'system',
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "href" TEXT,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "locations_name_key" ON "locations"("name");

-- CreateIndex
CREATE UNIQUE INDEX "locations_slug_key" ON "locations"("slug");

-- CreateIndex
CREATE INDEX "locations_active_name_idx" ON "locations"("active", "name");

-- CreateIndex
CREATE UNIQUE INDEX "colleges_short_name_key" ON "colleges"("short_name");

-- CreateIndex
CREATE INDEX "colleges_area_idx" ON "colleges"("area");

-- CreateIndex
CREATE UNIQUE INDEX "owners_email_key" ON "owners"("email");

-- CreateIndex
CREATE INDEX "owners_status_idx" ON "owners"("status");

-- CreateIndex
CREATE UNIQUE INDEX "students_email_key" ON "students"("email");

-- CreateIndex
CREATE INDEX "students_college_id_idx" ON "students"("college_id");

-- CreateIndex
CREATE INDEX "students_status_idx" ON "students"("status");

-- CreateIndex
CREATE UNIQUE INDEX "properties_slug_key" ON "properties"("slug");

-- CreateIndex
CREATE INDEX "properties_owner_id_idx" ON "properties"("owner_id");

-- CreateIndex
CREATE INDEX "properties_location_id_idx" ON "properties"("location_id");

-- CreateIndex
CREATE INDEX "properties_listing_status_verification_status_area_idx" ON "properties"("listing_status", "verification_status", "area");

-- CreateIndex
CREATE INDEX "properties_area_gender_idx" ON "properties"("area", "gender");

-- CreateIndex
CREATE INDEX "properties_availability_status_availability_updated_at_idx" ON "properties"("availability_status", "availability_updated_at");

-- CreateIndex
CREATE INDEX "rooms_property_id_idx" ON "rooms"("property_id");

-- CreateIndex
CREATE INDEX "rooms_sharing_monthly_rent_idx" ON "rooms"("sharing", "monthly_rent");

-- CreateIndex
CREATE INDEX "property_images_property_id_idx" ON "property_images"("property_id");

-- CreateIndex
CREATE INDEX "property_college_distances_college_id_distance_km_idx" ON "property_college_distances"("college_id", "distance_km");

-- CreateIndex
CREATE INDEX "property_college_distances_property_id_idx" ON "property_college_distances"("property_id");

-- CreateIndex
CREATE UNIQUE INDEX "property_college_distances_property_id_college_id_key" ON "property_college_distances"("property_id", "college_id");

-- CreateIndex
CREATE INDEX "reviews_property_id_created_at_idx" ON "reviews"("property_id", "created_at");

-- CreateIndex
CREATE INDEX "enquiries_property_id_idx" ON "enquiries"("property_id");

-- CreateIndex
CREATE INDEX "enquiries_student_id_idx" ON "enquiries"("student_id");

-- CreateIndex
CREATE INDEX "enquiries_owner_id_status_idx" ON "enquiries"("owner_id", "status");

-- CreateIndex
CREATE INDEX "enquiry_timeline_enquiry_id_timestamp_idx" ON "enquiry_timeline"("enquiry_id", "timestamp");

-- CreateIndex
CREATE INDEX "saved_properties_student_id_idx" ON "saved_properties"("student_id");

-- CreateIndex
CREATE INDEX "saved_properties_property_id_idx" ON "saved_properties"("property_id");

-- CreateIndex
CREATE UNIQUE INDEX "saved_properties_student_id_property_id_key" ON "saved_properties"("student_id", "property_id");

-- CreateIndex
CREATE INDEX "availability_updates_property_id_updated_at_idx" ON "availability_updates"("property_id", "updated_at");

-- CreateIndex
CREATE INDEX "property_analytics_events_property_id_type_created_at_idx" ON "property_analytics_events"("property_id", "type", "created_at");

-- CreateIndex
CREATE INDEX "listing_reports_property_id_idx" ON "listing_reports"("property_id");

-- CreateIndex
CREATE INDEX "listing_reports_status_created_at_idx" ON "listing_reports"("status", "created_at");

-- CreateIndex
CREATE INDEX "notifications_role_read_created_at_idx" ON "notifications"("role", "read", "created_at");

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_college_id_fkey" FOREIGN KEY ("college_id") REFERENCES "colleges"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "properties" ADD CONSTRAINT "properties_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "properties" ADD CONSTRAINT "properties_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "owners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_images" ADD CONSTRAINT "property_images_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_college_distances" ADD CONSTRAINT "property_college_distances_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_college_distances" ADD CONSTRAINT "property_college_distances_college_id_fkey" FOREIGN KEY ("college_id") REFERENCES "colleges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "owners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiry_timeline" ADD CONSTRAINT "enquiry_timeline_enquiry_id_fkey" FOREIGN KEY ("enquiry_id") REFERENCES "enquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_properties" ADD CONSTRAINT "saved_properties_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_properties" ADD CONSTRAINT "saved_properties_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability_updates" ADD CONSTRAINT "availability_updates_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_analytics_events" ADD CONSTRAINT "property_analytics_events_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_reports" ADD CONSTRAINT "listing_reports_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE;

