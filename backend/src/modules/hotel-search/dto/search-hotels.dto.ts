import { BaseDto } from "../../../common/dto/base.dto.js";
import { buildSearchHotelsSchema } from "./search-hotels.schema.js";

export type { SearchHotelsInput } from "./search-hotels.schema.js";

export class SearchHotelsDto extends BaseDto {
  static schema = buildSearchHotelsSchema(() => new Date());
}
