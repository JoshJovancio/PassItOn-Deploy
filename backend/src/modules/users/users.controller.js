import { usersService } from "./users.service.js";
import { sendSuccess } from "../../utils/apiResponse.js";

export const getProfile = async (req, res) => {
  const user = await usersService.getProfile(req.user.id);
  return sendSuccess(res, {
    message: "Profile retrieved",
    data: { user },
  });
};

export const updateProfile = async (req, res) => {
  const user = await usersService.updateProfile(req.user.id, req.validatedBody);
  return sendSuccess(res, {
    message: "Profile updated successfully",
    data: { user },
  });
};

export const updateLocation = async (req, res) => {
  const user = await usersService.updateLocation(req.user.id, req.validatedBody);
  return sendSuccess(res, {
    message: "Location and search radius updated successfully",
    data: { user },
  });
};

export const getDashboardSummary = async (req, res) => {
  const summary = await usersService.getDashboardSummary(req.user.id);
  return sendSuccess(res, {
    message: "Dashboard summary retrieved",
    data: { summary },
  });
};
