import { z } from "zod";
import { chatService } from "./chat.service.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { validateQuery } from "../../utils/validate.js";

const optionalInt = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return undefined;
  return Number(val);
}, z.number().int().optional());

const listMessagesQuerySchema = z.object({
  page: optionalInt.refine((v) => v === undefined || v >= 1, {
    message: "page must be >= 1",
  }),
  limit: optionalInt.refine((v) => v === undefined || (v >= 1 && v <= 100), {
    message: "limit must be between 1 and 100",
  }),
});

export const validateListMessagesQuery = validateQuery(listMessagesQuerySchema);

export const getTransactionMessages = async (req, res) => {
  const result = await chatService.getRoomMessages(
    req.validatedParams.id,
    req.user,
    req.validatedQuery,
  );

  return sendSuccess(res, {
    message: "Transaction Room messages retrieved",
    data: result,
  });
};
