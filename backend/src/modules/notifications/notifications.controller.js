import { notificationsService } from "./notifications.service.js";
import { sendSuccess } from "../../utils/apiResponse.js";

export const listNotifications = async (req, res) => {
  const result = await notificationsService.list(
    req.user.id,
    req.validatedQuery,
  );

  return sendSuccess(res, {
    message: "Notifications retrieved",
    data: result,
  });
};

export const markNotificationRead = async (req, res) => {
  const notification = await notificationsService.markRead(
    req.validatedParams.id,
    req.user.id,
  );

  return sendSuccess(res, {
    message: "Notification marked as read",
    data: { notification },
  });
};

export const markAllNotificationsRead = async (req, res) => {
  const result = await notificationsService.markAllRead(req.user.id);

  return sendSuccess(res, {
    message: "All notifications marked as read",
    data: result,
  });
};
