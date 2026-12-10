// server/modules/center/services/centerNotifications.ts
//
// The e-mails sent when a center is created: one to the admin, one welcome
// to the center. Fire-and-forget — `notificationService` never throws, so a
// mail problem can never break the creation itself.
import type { Center } from "@prisma/client";
import { notificationService } from "../../../shared/notification/notification.service";
import { CENTER_EVENTS } from "../../../shared/logger/events/center.events";

export function notifyCenterCreated(center: Center, requestId?: string): void {
  void notificationService.notifyAdmin({
    module: "CENTER",
    event: CENTER_EVENTS.CREATE_CENTER,
    title: "New Center Added",
    message: `A new center "${center.centerName}" (${center.displayCode}) has been added.`,
    requestId,
    centerId: center.id,
    metadata: {
      centerId: center.id,
      displayCode: center.displayCode,
      centerName: center.centerName,
      email: center.email,
      mobileNumber: center.mobileNumber,
      city: center.city,
    },
  });

  void notificationService.notifyCenter({
    module: "CENTER",
    event: CENTER_EVENTS.CREATE_CENTER,
    title: "Welcome to Matrata",
    message: `Your center "${center.centerName}" (${center.displayCode}) has been registered successfully.`,
    requestId,
    centerId: center.id,
    metadata: {
      displayCode: center.displayCode,
      centerName: center.centerName,
      status: center.status,
    },
  });
}