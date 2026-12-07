import type { Request, Response } from 'express';

import type { ReverseGeocoder } from './geocoding.types.js';
import { reverseGeocodeQuerySchema } from './geocoding.schemas.js';

export class GeocodingController {
  readonly #geocoder: ReverseGeocoder;

  constructor(geocoder: ReverseGeocoder) {
    this.#geocoder = geocoder;
  }

  /** GET /geocoding/reverse?lat=..&lng=..  ->  ReverseGeocodeResult */
  reverse = async (req: Request, res: Response): Promise<void> => {
    const point = reverseGeocodeQuerySchema.parse(req.query);
    const result = await this.#geocoder.reverse(point);
    res.status(200).json(result);
  };
}
