/*
 * lib/data/point-doc.ts
 * The stored shape of a new point, shared by POST /api/sales-points and the
 * JSON import (POST /api/sales-points/import) so both write the same document.
 */

import { ObjectId } from 'mongodb'
import type { z } from 'zod'
import { DEFAULT_POINT_TYPE } from '@/lib/point-type'
import type { salesPointSchema } from '@/lib/validators'

export type SalesPointInput = z.infer<typeof salesPointSchema>

export function buildPointDoc(data: SalesPointInput, now: Date) {
  return {
    cityId: new ObjectId(data.cityId),
    neighborhoodId: data.neighborhoodId ? new ObjectId(data.neighborhoodId) : null,
    extraLabel: data.extraLabel ?? null,
    googleMapUrl: data.googleMapUrl,
    vip: data.vip,
    type: data.type ?? DEFAULT_POINT_TYPE,
    active: data.active,
    lat: data.lat,
    lng: data.lng,
    socialLinks: {
      x: data.socialLinks.x || '',
      facebook: data.socialLinks.facebook || '',
      whatsapp: data.socialLinks.whatsapp || '',
      linkedin: data.socialLinks.linkedin || '',
      email: data.socialLinks.email || '',
      messenger: data.socialLinks.messenger || '',
      snapchat: data.socialLinks.snapchat || '',
    },
    legacyId: null,
    createdAt: now,
    updatedAt: now,
  }
}
