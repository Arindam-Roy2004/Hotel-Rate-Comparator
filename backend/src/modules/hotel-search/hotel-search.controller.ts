import type { Request, Response } from "express";
import { validated } from "../../common/middleware/validate.middleware.js";
import ApiResponse from "../../common/utils/api-response.js";
import { disconnectSignal } from "../../common/utils/disconnect-signal.js";
import type { SearchHotelsInput } from "./dto/search-hotels.dto.js";
import type { HotelSearchService } from "./hotel-search.service.js";

export const createHotelSearchController = (service: HotelSearchService) => ({
  search: async (req: Request, res: Response) => {
    const query = validated<SearchHotelsInput>(req, "body");
    // Closing the tab or pressing Cancel drops the connection, which cancels the workflow.
    const result = await service.search(query, disconnectSignal(res));
    ApiResponse.ok(res, result.outcome === "found" ? "Best rate found" : "No hotels found", result);
  },
});
