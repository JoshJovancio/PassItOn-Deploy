import { categoriesService } from "./categories.service.js";
import { sendSuccess } from "../../utils/apiResponse.js";

export const listCategories = async (req, res) => {
  const includeInactive =
    req.user?.role === "ADMIN" && req.query.includeInactive === "true";

  const categories = await categoriesService.list({ includeInactive });

  return sendSuccess(res, {
    message: "Categories retrieved",
    data: { categories },
  });
};

export const createCategory = async (req, res) => {
  const category = await categoriesService.create(
    req.validatedBody,
    req.user.id,
  );

  return sendSuccess(res, {
    statusCode: 201,
    message: "Category created successfully",
    data: { category },
  });
};

export const updateCategory = async (req, res) => {
  const category = await categoriesService.update(
    req.validatedParams.id,
    req.validatedBody,
    req.user.id,
  );

  return sendSuccess(res, {
    message: "Category updated successfully",
    data: { category },
  });
};
