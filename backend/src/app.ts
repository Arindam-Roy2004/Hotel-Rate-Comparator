import cors from "cors";
import express from "express";
import helmet from "helmet";
import { errorHandler } from "./common/middleware/error-handler.js";
import { createHotelSearchRouter } from "./modules/hotel-search/hotel-search.routes.js";
import type { HotelSearchService } from "./modules/hotel-search/hotel-search.service.js";
import { createMockSupplierRouter } from "./modules/mock-suppliers/mock-supplier.routes.js";
import { SUPPLIERS } from "./modules/suppliers/suppliers.js";

export type AppDeps = {
  hotelSearch: HotelSearchService;
  frontendOrigin: string;
  mockSuppliersEnabled: boolean;
};

export const createApp = ({ hotelSearch, frontendOrigin, mockSuppliersEnabled }: AppDeps) => {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: frontendOrigin }));
  app.use(express.json({ limit: "10kb" }));

  app.get("/health", (_req, res) => {
    res.json({ ok: true, service: "hotel-rate-comparator-api" });
  });

  app.use("/api/search-hotels", createHotelSearchRouter(hotelSearch));

  if (mockSuppliersEnabled) {
    // /supplierA/hotels, /supplierB/hotels, ...
    for (const supplier of SUPPLIERS) {
      app.use(`/supplier${supplier.id}`, createMockSupplierRouter(supplier.id));
    }
  }

  app.use("/api", (_req, res) => {
    res.status(404).json({ success: false, message: "Route not found" });
  });

  app.use(errorHandler);

  return app;
};
