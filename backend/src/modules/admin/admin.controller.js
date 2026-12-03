import { adminService } from "./admin.service.js";
import { sendSuccess } from "../../utils/apiResponse.js";

export const getSystemMetrics = async (req, res) => {
  const metrics = await adminService.getSystemMetrics(req.validatedQuery);

  return sendSuccess(res, {
    message: "System metrics and logs retrieved",
    data: { metrics },
  });
};

export const listUsers = async (req, res) => {
  const result = await adminService.listUsers(req.validatedQuery);

  return sendSuccess(res, {
    message: "Users retrieved",
    data: result,
  });
};

export const updateUserRole = async (req, res) => {
  const user = await adminService.updateUserRole(
    req.validatedParams.id,
    req.validatedBody,
    req.user,
  );

  return sendSuccess(res, {
    message: "User role updated successfully",
    data: { user },
  });
};

export const updateUserStatus = async (req, res) => {
  const user = await adminService.updateUserStatus(
    req.validatedParams.id,
    req.validatedBody,
    req.user,
  );

  return sendSuccess(res, {
    message: "User status updated successfully",
    data: { user },
  });
};
