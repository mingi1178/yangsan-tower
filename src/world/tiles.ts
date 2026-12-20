import { podium } from './frontage'
import * as T from 'three'
import { hasCustomShell } from './plantLayout'
import { unpack, type Data, type Tile, type Point } from '../model'
import { Batch, pick, random, surface, local } from './batch'
import { courtPaving, type Paving } from './courtPaving'
import { riverbank, type Shore } from './shore'
import { buildingStyle, canvasMap } from './architecture'
interface Cell {
  id: number
  members: number[]
  paving?: Paving
  shore: Shore[]
}

function entrances(tile: Cell, data: Data, parent: T.Group, low: boolean) {
  const facade = new Batch(),
    lettering = new Batch()
  const atlas = document.createElement('canvas')
  const names = tile.members.filter(
    (i) => data.city.buildings[i].name && !hasCustomShell(data.city.buildings[i]),
  )
  const rows = Math.max(1, Math.ceil(names.length / 4))
  atlas.width = low ? 512 : 1024
  atlas.height = rows * (low ? 48 : 80)
  const pen = atlas.getContext('2d')!
  const W = atlas.width / 4,
    H = atlas.height / rows
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  for (const i of tile.members) {
    const b = podium(data.city.buildings[i])
    if (hasCustomShell(b)) continue
    const style = buildingStyle(b),
      apart = style === 'apartments',
      shop = style === 'office' || style === 'school',
      shed = style === 'factory'
    const rand = random(i * 1127 + 48)
    const wall = pick([0xe3e6e4, 0xf3eee3, 0xe3e4de, 0xe6dcc9], rand())
    const accent = pick([0x264b58, 0xb66d46, 0x495f77, 0x537577, 0x843d41], rand())
    const ring = b.rings[0],
      top = b.h,
      storey = (b.h - b.base) / b.levels
    const edges = ring
      .map(([x, z], n) => {
        const [u, v] = ring[(n + 1) % ring.length]
        return { x, z, angle: Math.atan2(v - z, u - x), len: Math.hypot(v - z, u - x) }
      })
      .sort((a, b) => b.len - a.len)
    const label = apart ? (edges.find((e) => e.len >= 8.5 && e.len <= 13.6) ?? edges[0]) : edges[0]
    for (let k = 0; k < edges.length; k++) {
      const e = edges[k],
        { x, z, angle, len } = e
      if (len < 4.8) continue
      const at = (i: number, y: number, j: number): Point => local(x, y, z, angle, i, -j)
      const box = (i: number, y: number, j: number, w: number, h: number, d: number, c: number) =>
        facade.box(...at(i, y, j), w, h, d, c, angle, 0.71, false)
      const mid = at(len / 2, 0, 0.1),
        ground = data.height(mid[0], mid[2])
      if (ground > top - 2.87) continue
      const strip = apart && (len > 13.6 || len < 8.5)
      if ((strip || shop) && len > 11.2) {
        const cols = Math.round(len / (apart ? 10.8 : 6.5))
        for (let j = 0; j < cols; j++) {
          const dx = ((j + 0.5) * len) / cols
          const wide = (len / cols) * (apart ? 0.54 : 0.924)
          if (strip)
            box(dx + wide * 0.5, ground + (top - ground) / 2, 0.081, 0.35, top - ground, 0.38, wall)
          if (!low || k < 3) {
            for (let l = 1; l < b.levels; l++) {
              const y = top - l * storey + 0.11
              // Horizontal slab noses, sun shades and ventilator boxes at real storey intervals.
              if (l % 2 !== 0 && low) continue
              if (strip || k < 2) box(dx, y, 0.22, wide, 0.158, 0.54, strip ? wall : 0xa9b7bb)
              if (strip && rand() < 0.15)
                box(dx - wide * 0.31, y + 0.52, 0.33, 0.91, 0.68, 0.49, 0xb7bab8)
            }
          }
        }
      }
      if (k < 2 && len > 8) {
        const center = len * 0.46
        const dh = Math.min(shed ? 4.1 : 2.9, top - ground - 0.42)
        box(center, ground + dh / 2, 0.096, shed ? 5.19 : 3.04, dh, 0.29, 0x264754)
        box(center, ground + 0.153, 0.78, shed ? 5.62 : 3.5, 0.31, 1.54, 0xa5a69e)
        box(center, ground + dh + 0.08, 0.83, shed ? 5.71 : 4.15, 0.32, 1.87, accent)
        for (const f of [-1, 0, 1])
          box(center + f * 1.42, ground + dh * 0.5, 0.25, 0.11, dh, 0.15, wall)
        if (shop && len > 16) {
          for (let j = 0; j < Math.floor(len / 4); j++) {
            const m = ((j + 0.5) * len) / Math.floor(len / 4)
            if (Math.abs(m - center) < 3) continue
            box(m, ground + 1.69, 0.17, 3.62, 2.84, 0.25, 0x455f65)
            box(
              m,
              ground + 2.76,
              0.38,
              3.7,
              0.62,
              0.77,
              pick([0x9c4d46, 0xde9a4f, 0x264f57, 0xdfd4bf, 0x3f6076], rand()),
            )
            box(m, ground + 1.22, 0.27, 0.08, 2.33, 0.12, 0xe4e3d9)
          }
        }
        if (shed && len > 23) {
          for (let j = 0; j < 6; j++) box(4 + j * 2.3, top + 0.27, -2.75, 1.37, 0.48, 3.68, 0x475f76)
        }
      }
      if (b.name && e === label && len > 4.8) {
        const idx = names.indexOf(i)
        const col = idx % 4,
          row = Math.floor(idx / 4)
        const text = apart ? b.name.replace('동', '') : b.name
        if (!apart) {
          pen.fillStyle = ['#285a66', '#354453', '#99513f', '#faf8ed'][i % 4]
          pen.fillRect(col * W, row * H, W, H)
        }
        pen.fillStyle = apart ? '#40576a' : i % 4 === 3 ? '#143d49' : '#faf3d9'
        pen.font = `700 ${H * (apart ? 0.86 : 0.57)}px "Apple SD Gothic Neo", system-ui,sans-serif`
        pen.fillText(text, W * (col + 0.5), H * (row + 0.51), W * 0.92)
        const z0 = apart ? 0.33 : 0.45,
          tw = Math.min(len * 0.79, apart ? 5.1 : Math.min(20, 3.3 + text.length * 1.27))
        const th = apart ? 2.7 : Math.min(tw * 0.24, 1.91)
        const x1 = len / 2 + tw * 0.5,
          x2 = len / 2 - tw * 0.5,
          y1 = Math.max(ground + 0.71, top - (apart ? 10 : 3.4))
        lettering.quad(
          at(x1, y1, z0),
          at(x1, y1 + th, z0),
          at(x2, y1 + th, z0),
          at(x2, y1, z0),
          0xffffff,
          1,
          1,
          0.25,
          1 / rows,
          col * 0.25,
          1 - (row + 1) / rows,
        )
      }
    }
  }
  if (facade.idx.length) facade.add(parent, surface(), 'shopfronts', false)
  if (lettering.idx.length) {
    const mat = new T.MeshLambertMaterial({
      map: canvasMap(atlas, false),
      alphaTest: 0.29,
      side: T.DoubleSide,
      emissive: 0x090908,
    })
    lettering.add(parent, mat, 'doorplates', false)
  }
}

// Entrances own their geometry, materials and lettering. Paving shares its
// material across the city. Gravel shares both its geometry and material.
function releaseTile(group: T.Group) {
  group.removeFromParent()
  for (const mesh of group.children) {
    if (mesh instanceof T.InstancedMesh) {
      mesh.dispose()
    } else if (mesh instanceof T.Mesh) {
      mesh.geometry.dispose()
      if (mesh.name === 'residential-walks') continue
      mesh.material.map?.dispose()
      mesh.material.dispose()
    }
  }
  group.clear()
}

/** Map insertion order doubles as recency order. Active neighbours on a
 * seam always stay together, even when they exceed the retention budget. */
export function detailTiles(scene: T.Scene, data: Data, low: boolean) {
  const shoreline = riverbank(data, low)
  const pave = courtPaving()
  const cells = new Map<number, T.Group>(),
    loading = new Map<number, Promise<void>>(),
    failed = new Set<number>()
  let active = new Set<number>(),
    lastX = Infinity,
    lastZ = Infinity,
    lastRange = -1
  let revision = 0
  let limit = 16
  let gravel = true
  const gravelMeshes = new Map<number, T.Object3D>()
  const trim = () => {
    for (const [id, group] of cells) {
      if (cells.size <= limit) break
      if (active.has(id)) continue
      gravelMeshes.delete(id)
      cells.delete(id)
      releaseTile(group)
      revision++
    }
  }
  const request = (entry: Tile) => {
    const k = entry.id
    if (cells.has(k) || loading.has(k) || failed.has(k)) return
    const task = unpack(entry.url)
      .then((raw) => {
        // The user may already have crossed another tile while loading.
        if (low && !active.has(k)) return
        const tile: Cell = JSON.parse(new TextDecoder().decode(raw))
        if (tile.id !== k) throw new Error('상세 구역 번호 오류')
        const obj = new T.Group()
        obj.name = 'detail-' + k
        entrances(tile, data, obj, low)
        if (tile.paving) pave(obj, tile.id, tile.paving)
        shoreline(tile.id, tile.shore, obj)
        const stones = obj.getObjectByName('river-gravel')
        if (stones) {
          stones.visible = gravel
          gravelMeshes.set(k, stones)
        }
        obj.visible = active.has(k)
        scene.add(obj)
        cells.set(k, obj)
        revision++
        trim()
      })
      .catch(() => {
        failed.add(k)
      })
      .finally(() => {
        loading.delete(k)
      })
    loading.set(k, task)
  }
  const update = (camera: T.Camera, focus: T.Vector3, width: number, simple = false, level = 5) => {
    const field = camera instanceof T.PerspectiveCamera
    const { x, z } = field ? camera.position : focus
    gravel = !simple || (field ? camera.position.y < 58 : width < 80)
    for (const stones of gravelMeshes.values()) stones.visible = gravel
    const nextLimit = low ? [2, 4, 6, 10, 12][level - 1] : 16
    if (nextLimit !== limit) {
      limit = nextLimit
      lastX = Infinity
    }
    const radius = low ? [85, 125, 160, 182, 182][level - 1] : 341
    // At a close board zoom the old 255 m minimum always loaded all four
    // neighbours, even when looking straight at the centre of a 500 m tile.
    const minimum = low && level <= 3 ? radius : 255
    const range = field ? radius : width < 980 ? Math.max(minimum, width * 0.57) : 0
    if (Math.abs(range - lastRange) < 6 && Math.abs(x - lastX) + Math.abs(z - lastZ) < 24) return
    lastRange = range
    lastX = x
    lastZ = z
    active = new Set()
    for (const tile of data.manifest.tiles) {
      const [x1, z1, x2, z2] = tile.boundsXZ
      const d = Math.hypot(Math.max(x1 - x, 0, x - x2), Math.max(z1 - z, 0, z - z2))
      if (range && d < range) {
        active.add(tile.id)
        const existing = cells.get(tile.id)
        if (low && existing) {
          cells.delete(tile.id)
          cells.set(tile.id, existing)
        } else request(tile)
      }
    }
    trim()
    for (const [id, group] of cells) {
      const visible = active.has(id)
      if (visible !== group.visible) revision++
      group.visible = visible
    }
  }
  return {
    cells,
    get revision() {
      return revision
    },
    loading,
    failed,
    update,
    retry() {
      failed.clear()
      lastX = Infinity
    },
  }
}
