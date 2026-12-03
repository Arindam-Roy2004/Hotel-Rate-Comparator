import { Router } from "express";
import { asyncHandler } from "../../common/middleware/async-handler.js";
import validate from "../../common/middleware/validate.middleware.js";
import { SearchHotelsDto } from "./dto/search-hotels.dto.js";
import { createHotelSearchController } from "./hotel-search.controller.js";
import type { HotelSearchService } from "./hotel-search.service.js";

export const createHotelSearchRouter = (service: HotelSearchService) => {
  const router = Router();
  const controller = createHotelSearchController(service);

  router.post("/", validate({ body: SearchHotelsDto }), asyncHandler(controller.search));

  return router;
};
