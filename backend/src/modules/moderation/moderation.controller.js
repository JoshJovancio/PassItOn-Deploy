import { moderationService } from "./moderation.service.js";
import { sendSuccess } from "../../utils/apiResponse.js";

export const submitReport = async (req, res) => {
  const report = await moderationService.submitReport(
    req.user,
    req.validatedBody,
  );

  return sendSuccess(res, {
    statusCode: 201,
    message: "Incident report submitted for moderation review",
    data: { report },
  });
};

export const listReports = async (req, res) => {
  const result = await moderationService.listReports(req.validatedQuery);

  return sendSuccess(res, {
    message: "Incident reports retrieved",
    data: result,
  });
};

export const getReportById = async (req, res) => {
  const report = await moderationService.getReportById(req.validatedParams.id);

  return sendSuccess(res, {
    message: "Incident report retrieved",
    data: { report },
  });
};

export const resolveReport = async (req, res) => {
  const report = await moderationService.resolveReport(
    req.validatedParams.id,
    req.user,
    req.validatedBody,
  );

  return sendSuccess(res, {
    message: `Report ${report.status.toLowerCase()} with action ${req.validatedBody.action}`,
    data: { report },
  });
};
