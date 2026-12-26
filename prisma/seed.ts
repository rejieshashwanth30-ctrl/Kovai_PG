import fs from "node:fs";
import path from "node:path";
import { getDb } from "../src/lib/db";
import { DEMO_LOCATIONS, DEMO_COLLEGES } from "../src/data/locations";
import { DEMO_OWNERS, DEMO_STUDENTS } from "../src/data/demo-users";
import { DEMO_PROPERTIES } from "../src/data/demo-properties";
import { DEMO_ENQUIRIES, DEMO_REPORTS, DEMO_NOTIFICATIONS } from "../src/data/demo-enquiries";
import { toDbAccommodationType, toDbGender } from "../src/lib/prisma-mappers";

function loadEnvFile() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
    throw new Error(
      "Refusing to run demo seed in production. Set ALLOW_DEMO_SEED=true explicitly for local/staging dev only."
    );
  }
  loadEnvFile();
  const prisma = await getDb();
  console.log("Seeding Kovai PG database on Neon PostgreSQL...");

  try {
    // 1. Locations
    for (const loc of DEMO_LOCATIONS) {
      await prisma.location.upsert({
        where: { id: loc.id },
        update: {
          name: loc.name,
          slug: loc.slug,
          city: loc.city,
          pincode: loc.pincode,
          placeId: loc.placeId ?? null,
          lat: loc.coordinates.lat,
          lng: loc.coordinates.lng,
          active: loc.active,
          landmarks: loc.landmarks,
          description: loc.description ?? null,
        },
        create: {
          id: loc.id,
          name: loc.name,
          slug: loc.slug,
          city: loc.city,
          pincode: loc.pincode,
          placeId: loc.placeId ?? null,
          lat: loc.coordinates.lat,
          lng: loc.coordinates.lng,
          active: loc.active,
          landmarks: loc.landmarks,
          description: loc.description ?? null,
        },
      });
    }

    // 2. Colleges
    for (const col of DEMO_COLLEGES) {
      await prisma.college.upsert({
        where: { id: col.id },
        update: {
          name: col.name,
          shortName: col.shortName,
          area: col.area,
          lat: col.coordinates.lat,
          lng: col.coordinates.lng,
          aliases: col.aliases,
        },
        create: {
          id: col.id,
          name: col.name,
          shortName: col.shortName,
          area: col.area,
          lat: col.coordinates.lat,
          lng: col.coordinates.lng,
          aliases: col.aliases,
        },
      });
    }

    // 3. Owners
    for (const owner of DEMO_OWNERS) {
      await prisma.owner.upsert({
        where: { id: owner.id },
        update: {
          name: owner.name,
          email: owner.email,
          maskedPhone: owner.maskedPhone,
          whatsappRef: owner.whatsappRef ?? "",
          verified: owner.verified,
          memberSince: new Date(owner.memberSince),
          responseTimeLabel: owner.responseTimeLabel,
          responseRatePercent: owner.responseRatePercent,
          status: owner.status,
        },
        create: {
          id: owner.id,
          name: owner.name,
          email: owner.email,
          maskedPhone: owner.maskedPhone,
          whatsappRef: owner.whatsappRef ?? "",
          verified: owner.verified,
          memberSince: new Date(owner.memberSince),
          responseTimeLabel: owner.responseTimeLabel,
          responseRatePercent: owner.responseRatePercent,
          status: owner.status,
        },
      });
    }

    // 4. Students
    for (const stu of DEMO_STUDENTS) {
      await prisma.student.upsert({
        where: { id: stu.id },
        update: {
          name: stu.name,
          email: stu.email,
          phone: stu.phone ?? null,
          collegeId: stu.collegeId ?? null,
          preferredArea: stu.preferredArea ?? null,
          gender: stu.gender ? toDbGender(stu.gender) : null,
          budgetMin: stu.budgetMin ?? null,
          budgetMax: stu.budgetMax ?? null,
          preferredSharing: stu.preferredSharing ?? null,
          requiredFacilities: stu.requiredFacilities ?? [],
          moveInMonth: stu.moveInMonth ?? null,
          enquiriesCount: stu.enquiriesCount,
          status: stu.status ?? "active",
        },
        create: {
          id: stu.id,
          name: stu.name,
          email: stu.email,
          phone: stu.phone ?? null,
          collegeId: stu.collegeId ?? null,
          preferredArea: stu.preferredArea ?? null,
          gender: stu.gender ? toDbGender(stu.gender) : null,
          budgetMin: stu.budgetMin ?? null,
          budgetMax: stu.budgetMax ?? null,
          preferredSharing: stu.preferredSharing ?? null,
          requiredFacilities: stu.requiredFacilities ?? [],
          moveInMonth: stu.moveInMonth ?? null,
          enquiriesCount: stu.enquiriesCount,
          status: stu.status ?? "active",
          joinedAt: new Date(stu.joinedAt),
        },
      });
    }

    // 5. Properties + Rooms + Images + Nearby Colleges + Reviews
    const locationByName = new Map(DEMO_LOCATIONS.map((l) => [l.name.toLowerCase(), l.id]));

    for (const prop of DEMO_PROPERTIES) {
      const locationId = locationByName.get(prop.location.area.toLowerCase()) ?? null;
      await prisma.property.upsert({
        where: { id: prop.id },
        update: {
          name: prop.name,
          type: toDbAccommodationType(prop.type),
          gender: toDbGender(prop.gender),
          description: prop.description,
          highlights: prop.highlights,
          houseRules: prop.houseRules,
          noticePeriodDays: prop.noticePeriodDays,
          address: prop.location.address,
          area: prop.location.area,
          city: prop.location.city,
          state: prop.location.state,
          pincode: prop.location.pincode,
          placeId: prop.location.placeId ?? null,
          lat: prop.location.coordinates.lat,
          lng: prop.location.coordinates.lng,
          locationId,
          facilities: prop.facilities,
          totalBeds: prop.availability.totalBeds,
          availableBeds: prop.availability.availableBeds,
          availabilityStatus: prop.availability.status,
          availabilityUpdatedAt: new Date(prop.availability.lastUpdatedAt),
          availabilityUpdatedBy: prop.availability.updatedBy,
          ownerId: prop.ownerId,
          verificationStatus: prop.verificationStatus,
          verificationNote: prop.verificationNote ?? null,
          listingStatus: prop.listingStatus,
          isNew: Boolean(prop.isNew),
          isFeatured: Boolean(prop.isFeatured),
          viewsCount: prop.viewsCount,
          savesCount: Math.round(prop.viewsCount * 0.048),
          enquiriesCount: prop.enquiriesCount,
          whatsappClicksCount: Math.round(prop.enquiriesCount * 0.45),
          phoneClicksCount: Math.round(prop.enquiriesCount * 0.25),
          contactClicksCount: Math.round(prop.enquiriesCount * 0.7),
          directionsClicksCount: Math.round(prop.viewsCount * 0.032),
          rating: prop.rating,
          reviewsCount: prop.reviewsCount,
        },
        create: {
          id: prop.id,
          slug: prop.slug,
          name: prop.name,
          type: toDbAccommodationType(prop.type),
          gender: toDbGender(prop.gender),
          description: prop.description,
          highlights: prop.highlights,
          houseRules: prop.houseRules,
          noticePeriodDays: prop.noticePeriodDays,
          address: prop.location.address,
          area: prop.location.area,
          city: prop.location.city,
          state: prop.location.state,
          pincode: prop.location.pincode,
          placeId: prop.location.placeId ?? null,
          lat: prop.location.coordinates.lat,
          lng: prop.location.coordinates.lng,
          locationId,
          facilities: prop.facilities,
          totalBeds: prop.availability.totalBeds,
          availableBeds: prop.availability.availableBeds,
          availabilityStatus: prop.availability.status,
          availabilityUpdatedAt: new Date(prop.availability.lastUpdatedAt),
          availabilityUpdatedBy: prop.availability.updatedBy,
          ownerId: prop.ownerId,
          verificationStatus: prop.verificationStatus,
          verificationNote: prop.verificationNote ?? null,
          listingStatus: prop.listingStatus,
          isNew: Boolean(prop.isNew),
          isFeatured: Boolean(prop.isFeatured),
          viewsCount: prop.viewsCount,
          savesCount: Math.round(prop.viewsCount * 0.048),
          enquiriesCount: prop.enquiriesCount,
          whatsappClicksCount: Math.round(prop.enquiriesCount * 0.45),
          phoneClicksCount: Math.round(prop.enquiriesCount * 0.25),
          contactClicksCount: Math.round(prop.enquiriesCount * 0.7),
          directionsClicksCount: Math.round(prop.viewsCount * 0.032),
          rating: prop.rating,
          reviewsCount: prop.reviewsCount,
          createdAt: new Date(prop.createdAt),
        },
      });

      for (const room of prop.rooms) {
        await prisma.room.upsert({
          where: { id: room.id },
          update: {
            label: room.label,
            sharing: room.sharing,
            monthlyRent: room.monthlyRent,
            deposit: room.deposit,
            totalBeds: room.totalBeds,
            availableBeds: room.availableBeds,
            attachedBathroom: room.attachedBathroom,
            ac: room.ac,
          },
          create: {
            id: room.id,
            propertyId: prop.id,
            label: room.label,
            sharing: room.sharing,
            monthlyRent: room.monthlyRent,
            deposit: room.deposit,
            totalBeds: room.totalBeds,
            availableBeds: room.availableBeds,
            attachedBathroom: room.attachedBathroom,
            ac: room.ac,
          },
        });
      }

      for (let i = 0; i < prop.images.length; i++) {
        const img = prop.images[i];
        await prisma.propertyImage.upsert({
          where: { id: img.id },
          update: {
            url: img.url,
            alt: img.alt,
            category: img.category,
            isPrimary: Boolean(img.isPrimary),
            sortOrder: i,
          },
          create: {
            id: img.id,
            propertyId: prop.id,
            url: img.url,
            alt: img.alt,
            category: img.category,
            isPrimary: Boolean(img.isPrimary),
            sortOrder: i,
          },
        });
      }

      for (const nc of prop.nearbyColleges) {
        await prisma.propertyCollegeDistance.upsert({
          where: { propertyId_collegeId: { propertyId: prop.id, collegeId: nc.collegeId } },
          update: { distanceKm: nc.distanceKm },
          create: {
            id: `${prop.id}__${nc.collegeId}`,
            propertyId: prop.id,
            collegeId: nc.collegeId,
            distanceKm: nc.distanceKm,
          },
        });
      }

      for (const rev of prop.reviews) {
        await prisma.review.upsert({
          where: { id: rev.id },
          update: {
            studentName: rev.studentName,
            college: rev.college,
            rating: rev.rating,
            comment: rev.comment,
            stayedDuration: rev.stayedDuration,
          },
          create: {
            id: rev.id,
            propertyId: prop.id,
            studentName: rev.studentName,
            college: rev.college,
            rating: rev.rating,
            comment: rev.comment,
            stayedDuration: rev.stayedDuration,
            createdAt: new Date(rev.createdAt),
          },
        });
      }
    }

    // 6. Enquiries & timelines
    for (const enq of DEMO_ENQUIRIES) {
      const existing = await prisma.enquiry.findUnique({ where: { id: enq.id } });
      if (!existing) {
        await prisma.enquiry.create({
          data: {
            id: enq.id,
            propertyId: enq.propertyId,
            propertyName: enq.propertyName,
            propertyArea: enq.propertyArea,
            studentId: enq.studentId,
            studentName: enq.studentName,
            studentEmail: enq.studentEmail,
            ownerId: enq.ownerId,
            roomTypeLabel: enq.roomTypeLabel,
            preferredMoveInDate: new Date(enq.preferredMoveInDate),
            message: enq.message,
            status: enq.status,
            createdAt: new Date(enq.createdAt),
            updatedAt: new Date(enq.updatedAt),
            timeline: {
              create: enq.timeline.map((t) => ({
                status: t.status,
                note: t.note,
                timestamp: new Date(t.timestamp),
              })),
            },
          },
        });
      }
    }

    // 7. Saved properties
    for (const propId of [
      "prop-sri-sai-residency",
      "prop-urban-nest-womens",
      "prop-kovaipudur-ridge-podanur",
    ]) {
      await prisma.savedProperty.upsert({
        where: { studentId_propertyId: { studentId: "stu-01", propertyId: propId } },
        update: {},
        create: { studentId: "stu-01", propertyId: propId },
      });
    }

    // 8. Reports
    for (const rep of DEMO_REPORTS) {
      await prisma.listingReport.upsert({
        where: { id: rep.id },
        update: { status: rep.status },
        create: {
          id: rep.id,
          propertyId: rep.propertyId,
          propertyName: rep.propertyName,
          area: rep.area,
          reportedBy: rep.reportedBy,
          reason: rep.reason,
          details: rep.details,
          status: rep.status,
          createdAt: new Date(rep.createdAt),
        },
      });
    }

    // 9. Notifications
    for (const n of DEMO_NOTIFICATIONS) {
      await prisma.notification.upsert({
        where: { id: n.id },
        update: { read: n.read },
        create: {
          id: n.id,
          role: n.role,
          kind: n.kind ?? "system",
          title: n.title,
          description: n.description,
          href: n.href ?? null,
          read: n.read,
          createdAt: new Date(n.createdAt),
        },
      });
    }

    const [locCount, colCount, ownerCount, stuCount, propCount, roomCount, enqCount] =
      await Promise.all([
        prisma.location.count(),
        prisma.college.count(),
        prisma.owner.count(),
        prisma.student.count(),
        prisma.property.count(),
        prisma.room.count(),
        prisma.enquiry.count(),
      ]);

    console.log(
      `Seed complete on Neon PostgreSQL: ${locCount} locations, ${colCount} colleges, ${ownerCount} owners, ${stuCount} students, ${propCount} properties, ${roomCount} rooms, ${enqCount} enquiries.`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
