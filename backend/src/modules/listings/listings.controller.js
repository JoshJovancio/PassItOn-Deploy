import { listingsService } from "./listings.service.js";
import { sendSuccess } from "../../utils/apiResponse.js";

export const searchListings = async (req, res) => {
  const result = await listingsService.search(req.validatedQuery, req.user);

  return sendSuccess(res, {
    message: "Listings retrieved",
    data: result,
  });
};

export const getMyListings = async (req, res) => {
  const listings = await listingsService.getMyListings(
    req.user,
    req.validatedQuery,
  );

  return sendSuccess(res, {
    message: "Your listings retrieved",
    data: { listings },
  });
};

export const getListingById = async (req, res) => {
  const listing = await listingsService.getById(
    req.validatedParams.id,
    req.user,
  );

  return sendSuccess(res, {
    message: "Listing retrieved",
    data: { listing },
  });
};

export const createListing = async (req, res) => {
  const listing = await listingsService.create(
    req.user,
    req.validatedBody,
    req.files ?? [],
  );

  return sendSuccess(res, {
    statusCode: 201,
    message: "Listing published successfully",
    data: { listing },
  });
};

export const updateListing = async (req, res) => {
  const listing = await listingsService.update(
    req.validatedParams.id,
    req.user,
    req.validatedBody,
    req.files ?? [],
  );

  return sendSuccess(res, {
    message: "Listing updated successfully",
    data: { listing },
  });
};

export const deleteListing = async (req, res) => {
  const result = await listingsService.remove(req.validatedParams.id, req.user);

  return sendSuccess(res, {
    message: "Listing archived successfully",
    data: { listing: result },
  });
};
