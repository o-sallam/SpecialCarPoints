'use client'

import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { Hand } from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'
import { useActiveTheme } from '@/lib/hooks/use-active-theme'
import type { PointType } from '@/lib/point-type'

interface MapPoint {
  _id: string
  displayName: string
  cityName: string
  neighborhoodName: string | null
  extraLabel: string | null
  vip: boolean
  type: PointType
  googleMapUrl: string
  lat: number | null
  lng: number | null
}

type SelectionOrigin = 'map' | 'list'

interface MapViewProps {
  points: MapPoint[]
  selectedId: string | null
  /** MODIFIED (feature 004, contract 1): second arg = selection origin —
   *  marker clicks MUST pass 'map' (never 'list'). */
  onSelect: (id: string, origin: SelectionOrigin) => void
  /** NEW — suppresses the flyTo/popup effect for map-origin taps (FR-012). */
  selectionOrigin?: SelectionOrigin
  resizeSignal?: number // NEW — feature 003: bump to invalidate after container resize
}

const DEFAULT_CENTER: L.LatLngTuple = [24.7136, 46.6753]

const TYPE_TEXT: Record<PointType, string> = {
  sale_point: 'نقطة بيع',
  car_wash: 'مغسلة',
  both: 'نقطة بيع ومغسلة',
}

/** Read a CSS token (so markers follow the active theme), with a hex fallback. */
function token(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}

export default function MapView({
  points,
  selectedId,
  onSelect,
  selectionOrigin = 'list',
  resizeSignal = 0,
}: MapViewProps) {
  const mapRef = useRef<L.Map | null>(null)
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const markersRef = useRef<Map<string, L.Marker>>(new Map())
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null)
  const tileRef = useRef<L.TileLayer | null>(null)
  // last `points` array reference — used to tell a real point-set change (mount /
  // filter) apart from a mere selection change, so closing the sheet never
  // re-fits the map.
  const prevPointsRef = useRef<MapPoint[] | null>(null)
  const [activated, setActivated] = useState(false)
  // false until the first tiles have drawn: a shimmer shows, then the map fades in
  const [ready, setReady] = useState(false)

  // --- init / teardown ---
  useEffect(() => {
    if (mapContainerRef.current && !mapRef.current) {
      const map = L.map(mapContainerRef.current, {
        zoomControl: true,
        attributionControl: false,
        scrollWheelZoom: false,
        dragging: false,
      }).setView(DEFAULT_CENTER, 6)
      mapRef.current = map
    }
    return () => {
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
      }
    }
  }, [])

  const theme = useActiveTheme()

  // --- tile layer: OpenStreetMap in both themes ---
  // CARTO's basemaps (dark_all / voyager) now answer every request with an
  // "API KEY REQUIRED" image, so both themes use the OSM tiles; the theme look
  // comes from a CSS filter on the tile pane (.sc-map in globals.css): muted in
  // light so the type-coloured pins stand out, inverted to navy in dark.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const layer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    })
    layer.once('load', () => setReady(true))
    layer.addTo(map)
    tileRef.current = layer
    return () => {
      layer.remove()
      tileRef.current = null
    }
  }, [])

  // Tiles can be slow or blocked: never keep the map hidden for long.
  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 1500)
    return () => window.clearTimeout(t)
  }, [])

  function activateMap() {
    if (!activated) setActivated(true)
  }

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (activated) {
      map.scrollWheelZoom.enable()
      map.dragging.enable()
    } else {
      map.scrollWheelZoom.disable()
      map.dragging.disable()
    }
  }, [activated])

  // --- points markers (clustered) ---
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const markerMap = markersRef.current
    // teardown previous markers — cluster group (and its markers) or plain markers
    if (clusterRef.current) {
      map.removeLayer(clusterRef.current)
      clusterRef.current = null
    } else {
      markerMap.forEach((m) => map.removeLayer(m))
    }
    markerMap.clear()

    const valid = points.filter((p) => p.lat != null && p.lng != null)
    const primary = token('--color-primary', '#2563eb')
    const colors = {
      sale: token('--color-sale', '#1d4ed8'),
      wash: token('--color-wash', '#0f766e'),
    }

    // Build the clustering layer; on init failure fall back to plain markers so
    // the map never breaks (rollback safety, spec §10 / T6).
    try {
      const cg = L.markerClusterGroup({
        showCoverageOnHover: false,
        maxClusterRadius: 40,
        iconCreateFunction: (cluster) => badgeClusterIcon(cluster.getChildCount()),
      }).addTo(map)
      clusterRef.current = cg
    } catch (err) {
      clusterRef.current = null
    }

    const addMarker = (marker: L.Marker) => {
      if (clusterRef.current) clusterRef.current.addLayer(marker)
      else map.addLayer(marker)
    }

    valid.forEach((p) => {
      const selected = selectedId === p._id
      const size: [number, number] = selected ? [34, 44] : [28, 36]
      const anchor: [number, number] = selected ? [17, 41] : [14, 34]
      const icon = L.divIcon({
        className: '',
        html: pinHtml(p, selected, colors),
        iconSize: size,
        iconAnchor: anchor,
        popupAnchor: [0, -size[1] + 6],
      })

      const marker = L.marker([p.lat!, p.lng!], {
        icon,
        // accessible name for the marker button (Leaflet gives it role="button")
        title: `${p.displayName} — ${TYPE_TEXT[p.type]}${p.vip ? ' — VIP' : ''}`,
        zIndexOffset: selected ? 1000 : 0,
        // FR-013/FR-014: never bubble clicks up to the cluster group, so a
        // single individual-marker tap yields exactly one outcome.
        bubblingMouseEvents: false,
      })
      addMarker(marker)
      marker.bindPopup(
        `<div style="font-family:var(--font-body),sans-serif;min-width:160px">
           <strong style="font-size:13px;color:#0f172a">${escapeHtml(p.displayName)}</strong>
           <div style="font-size:12px;color:#64748b;margin-top:2px">${escapeHtml(p.cityName)}${p.neighborhoodName ? ` • حي ${escapeHtml(p.neighborhoodName)}` : p.extraLabel ? ` • ${escapeHtml(p.extraLabel)}` : ''}</div>
           <a href="${p.googleMapUrl}" target="_blank" rel="noopener" style="display:inline-block;margin-top:6px;font-size:12px;font-weight:600;color:${primary}">فتح في خرائط Google ←</a>
         </div>`,
      )
      marker.on('click', (e) => {
        // FR-013/FR-014: isolate the individual-marker handler from the
        // cluster group's zoom-on-click — explicit propagation control, never
        // visually masked. Exactly one outcome per tap: the sheet (no
        // zoom/pan/re-cluster via this path — contract 2).
        L.DomEvent.stopPropagation(e.originalEvent)
        onSelect(p._id, 'map')
      })
      markerMap.set(p._id, marker)
    })

    // Frame all points only when the point SET changes (initial mount or a
    // filter/category change) and nothing is selected. We deliberately do NOT
    // re-fit when only the selection changes — so closing the detail sheet or
    // tapping another marker leaves the current zoom/position untouched.
    const pointsChanged = prevPointsRef.current !== points
    prevPointsRef.current = points
    if (pointsChanged && valid.length > 0 && !selectedId) {
      const bounds = L.latLngBounds(valid.map((p) => [p.lat!, p.lng!] as L.LatLngTuple))
      map.fitBounds(bounds, { padding: [60, 60] })
    }
    // theme: pin colours follow the active theme's type tokens
  }, [points, selectedId, onSelect, theme])

  // --- fly to selected — LIST-origin only. Map-origin taps must NOT move the
  // map at all (FR-012, contract 1): no flyTo, no fitBounds — zoom/center stay
  // bit-identical. The detail sheet (opened by the parent for both origins)
  // is the single info surface, so we no longer open the Leaflet popup here.
  // The highlight itself (accent pin + z-offset) is driven by selectedId and
  // applies for BOTH origins.
  useEffect(() => {
    if (!selectedId || !mapRef.current) return
    if (selectionOrigin === 'map') return
    const marker = markersRef.current.get(selectedId)
    if (marker) {
      mapRef.current.flyTo(marker.getLatLng(), 14, { duration: 0.8 })
    }
  }, [selectedId, selectionOrigin])

  // --- feature 003: invalidate on wrapper resize (expand/minimize) ---
  // The parent swaps the wrapper's classes (fixed overlay vs in-page card);
  // window resize does NOT fire, so each bump re-measures the container twice:
  // immediately + once in rAF after layout settles (plan R2, contract C1).
  // Guarded to the mounted map; never tears down or rebuilds the instance
  // (FR-016), and never touches center/zoom, markers, or popups (C1).
  useEffect(() => {
    if (resizeSignal === 0) return
    const invalidate = () => mapRef.current?.invalidateSize()
    invalidate()
    requestAnimationFrame(invalidate)
  }, [resizeSignal])

  // --- feature 003: rAF-throttled window resize listener ---
  // Device rotation and mobile URL-bar height changes fire window resize but
  // do NOT change our wrapper's classes; re-measure so tiles re-render with no
  // blank/gray areas (FR-014, plan R2). Never alters center/zoom or re-triggers
  // fitBounds; added on mount, removed on unmount.
  useEffect(() => {
    let raf = 0
    const onResize = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        mapRef.current?.invalidateSize()
      })
    }
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div
      className="map-isolate relative h-full w-full"
      onClick={activateMap}
      onTouchEnd={activateMap}
    >
      {!ready && <div aria-hidden className="skeleton absolute inset-0 z-0" />}
      <div
        ref={mapContainerRef}
        className="sc-map absolute inset-0 z-0 transition-opacity duration-[var(--dur-base)] ease-[var(--ease-out)]"
        style={{ opacity: ready ? 1 : 0 }}
      />

      {/* Inactive until tapped, so the page scrolls past the map. A solid,
          high-contrast hint at the top: it never hides markers or blurs the map. */}
      {!activated && (
        <div className="absolute inset-0 z-[1000]">
          <span className="pointer-events-none absolute inset-x-0 top-4 mx-auto flex w-fit select-none items-center gap-2 rounded-[var(--radius-pill)] bg-[var(--color-text)] px-4 py-2.5 text-sm font-bold text-[var(--color-background)] shadow-[var(--shadow-lg)]">
            <Hand className="h-4 w-4" aria-hidden />
            اضغط للتفاعل مع الخريطة
          </span>
        </div>
      )}
    </div>
  )
}

function badgeClusterIcon(count: number): L.DivIcon {
  // neutral badge (clusters can mix types) on the button blue, white text (AA)
  const fill = token('--color-button', '#2563eb')
  const size = count >= 100 ? 46 : count >= 10 ? 42 : 38
  const fontSize = size - 20
  const label = `${count} نقطة في هذه المنطقة`
  return L.divIcon({
    className: '',
    html: `<div role="img" aria-label="${label}" title="${label}"
      style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:${fill};color:#fff;font-family:var(--font-body),sans-serif;font-weight:700;font-size:${fontSize}px;border:2.5px solid #fff;box-shadow:0 0 0 4px rgba(37,99,235,0.28),0 4px 12px rgba(0,0,0,0.35)">${count}</div>`,
    iconSize: L.point(size, size),
    iconAnchor: L.point(size / 2, size / 2),
  })
}

// White glyphs drawn inside the pin head (24-unit boxes, stroked).
const STORE_GLYPH = '<path d="M4 10V20h16V10"/><path d="M3 10 5 4h14l2 6Z"/><path d="M10 20v-5h4v5"/>'
const DROP_GLYPH = '<path d="M12 3s-6 6.4-6 10.5a6 6 0 0 0 12 0C18 9.4 12 3 12 3Z"/>'

/**
 * Map pin coloured by type: sale point blue with a store glyph, car wash teal
 * with a droplet, both split down the middle. VIP adds the gold star badge on
 * top; the selected pin is larger with an amber outline.
 */
function pinHtml(
  p: { _id: string; type: PointType; vip: boolean },
  selected: boolean,
  colors: { sale: string; wash: string },
): string {
  const w = selected ? 34 : 28
  const h = selected ? 44 : 36
  const gid = `pin-${p._id}`
  const both = p.type === 'both'
  const fill = both ? `url(#${gid})` : p.type === 'car_wash' ? colors.wash : colors.sale
  const glyph = p.type === 'car_wash' ? DROP_GLYPH : STORE_GLYPH
  const stroke = selected ? '#f59e0b' : '#fff'
  const star = p.vip
    ? `<span style="position:absolute;top:-2px;right:-5px;width:16px;height:16px;border-radius:9999px;background:#f59e0b;border:2px solid #fff;display:flex;align-items:center;justify-content:center;z-index:1">
        <svg width="8" height="8" viewBox="0 0 20 20" fill="#fff"><path d="M9.05 2.93c.3-.92 1.6-.92 1.9 0l1.07 3.29a1 1 0 0 0 .95.69h3.46c.97 0 1.37 1.24.59 1.81l-2.8 2.03a1 1 0 0 0-.37 1.12l1.07 3.29c.3.92-.76 1.69-1.54 1.12l-2.8-2.03a1 1 0 0 0-1.18 0l-2.8 2.03c-.78.57-1.83-.2-1.54-1.12l1.07-3.29a1 1 0 0 0-.36-1.12L2.98 8.72c-.78-.57-.38-1.81.59-1.81h3.46a1 1 0 0 0 .95-.69z"/></svg>
      </span>`
    : ''
  return `<div style="position:relative;width:${w}px;height:${h}px;filter:drop-shadow(0 3px 3px rgba(0,0,0,.3))">
    ${star}
    <svg width="${w}" height="${h}" viewBox="0 0 28 36" xmlns="http://www.w3.org/2000/svg">
      ${both ? `<defs><linearGradient id="${gid}" x1="0" x2="1" y1="0" y2="0"><stop offset="50%" stop-color="${colors.sale}"/><stop offset="50%" stop-color="${colors.wash}"/></linearGradient></defs>` : ''}
      <path d="M14 0C6.27 0 0 6.27 0 14c0 9.5 14 22 14 22s14-12.5 14-22C28 6.27 21.73 0 14 0Z" fill="${fill}" stroke="${stroke}" stroke-width="${selected ? 3 : 2.5}"/>
      <svg x="7" y="7" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${glyph}</svg>
    </svg>
  </div>`
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}
