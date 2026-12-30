//! Bind-pose mesh builder. Bake all vertices of one primitive at once.
//! Float output is compacted by the host into GPU XYZUV or CPU XYZRGBUV.
//! Normalized RGBA material bytes use the same layout in both renderers.
use super::IO;
fn normal(matrix: &[f64], x: f64, y: f64, z: f64) -> [f64; 3] {
    let a = matrix[0] * x + matrix[3] * y + matrix[6] * z;
    let b = matrix[1] * x + matrix[4] * y + matrix[7] * z;
    let c = matrix[2] * x + matrix[5] * y + matrix[8] * z;
    let len = (a * a + b * b + c * c).sqrt();
    if len == 0. {
        return [0.; 3];
    }
    let inv = 1. / len;
    [a * inv, b * inv, c * inv]
}
const PRODUCE: u32 = 3;
const SKIN: u32 = 5;
const METAL: u32 = 6;
const HAIR: u32 = 9;
const LEAF: u32 = 14;
#[unsafe(no_mangle)]
pub extern "C" fn bake(n: usize, kind: u32, color: u32, compact: bool, unlit: bool, paint: bool) {
    IO.with_borrow_mut(|s| {
        let (m, v) = s.split_at_mut(40);
        let base = [
            (color >> 16) as f64,
            ((color >> 8) & 255) as f64,
            (color & 255) as f64,
        ];
        let curved = matches!(kind, PRODUCE | HAIR | LEAF);
        let gloss = match kind {
            METAL => 48.,
            PRODUCE => 32.,
            HAIR => 13.,
            _ => 10.,
        };
        let (matrix, bounds) = m.split_at_mut(34);
        for p in v[..n * 14].chunks_exact_mut(14) {
            let (x, y, z) = (p[0], p[1], p[2]);
            let w = 1. / (matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15]);
            for j in 0..3 {
                let l =
                    (matrix[j] * x + matrix[j + 4] * y + matrix[j + 8] * z + matrix[j + 12]) * w;
                p[j] = l;
                bounds[j] = bounds[j].min(l);
                bounds[j + 3] = bounds[j + 3].max(l);
            }
            let (nx, ny, nz) = (p[3], p[4], p[5]);
            let local = normal(&matrix[16..25], nx, ny, nz);
            let ao = match kind {
                PRODUCE => 0.83 + 0.17 * ny,
                SKIN => 0.95 + 0.05 * ny,
                _ => 1.,
            };
            for j in 0..3 {
                p[6 + j] = 127.5 * (1. + local[j]);
                p[10 + j] = base[j] * if paint { p[10 + j] } else { 1. };
            }
            p[9] = kind as f64;
            p[13] = 255. * ao;
            if compact {
                continue;
            }
            if unlit {
                p.copy_within(10..13, 3);
                continue;
            }
            let [x, y, z] = normal(&matrix[25..34], nx, ny, nz);
            let sun = (-0.54 * x + 0.77 * y + 0.349 * z).max(0.);
            let rim = (0.7 * x + 0.5 * y - 0.5 * z).max(0.);
            let light = if kind == SKIN {
                0.875 + 0.08 * y + 0.195 * sun + 0.06 * rim
            } else {
                (0.754 + 0.144 * y + 0.307 * sun + 0.071 * rim)
                    * if curved { 0.915 + 0.121 * y } else { 1. }
            };
            let warmth = 0.13 * sun + 0.036 * y;
            let glow = sun.powi(12) * gloss + rim.powi(10) * if curved { 17. } else { 9. };
            p[3] = (p[10] * (light + 0.16 * warmth) + glow).min(255.);
            p[4] = (p[11] * light + glow).min(255.);
            p[5] = (p[12] * (light - warmth + 0.047) + glow).min(255.);
        }
    });
}
// Average untextured vertices sharing a grid cell and discard degenerates.
// Use a reusable open-addressed table with full coordinate comparisons.
use std::cell::RefCell;
#[derive(Default)]
struct Grid {
    table: Vec<usize>,
    keys: Vec<[i32; 3]>,
    ids: Vec<usize>,
}
thread_local! {static GRID:RefCell<Grid>=RefCell::new(Grid::default());}
#[unsafe(no_mangle)]
pub extern "C" fn simplify(n: usize, indices: usize, stride: usize, density: f64) -> usize {
    IO.with_borrow_mut(|buf| {
        GRID.with_borrow_mut(|g| {
            let Grid { table, keys, ids } = g;
            let cap = (n * 2).next_power_of_two();
            table.resize(cap, 0);
            table.fill(0);
            keys.clear();
            ids.clear();
            let (all, triangles) = buf.split_at_mut(n * (stride + 8));
            let (points, materials) = all.split_at_mut(n * stride);
            for i in 0..n {
                let start = i * stride;
                let key =
                    std::array::from_fn(|k| (points[start + k] * density + 0.5).floor() as i32);
                let mut at = ((key[0] as usize).wrapping_mul(73856093)
                    ^ (key[1] as usize).wrapping_mul(19349663)
                    ^ (key[2] as usize).wrapping_mul(83492791))
                    & (cap - 1);
                while table[at] != 0 && keys[table[at] - 1] != key {
                    at = (at + 1) & (cap - 1);
                }
                let id = if table[at] == 0 {
                    let id = keys.len();
                    keys.push(key);
                    table[at] = id + 1;
                    points.copy_within(start..start + stride, id * stride);
                    materials.copy_within(i * 8..i * 8 + 8, id * 8);
                    points[(id + 1) * stride - 2] = 0.;
                    points[(id + 1) * stride - 1] = 1.;
                    id
                } else {
                    let id = table[at] - 1;
                    let j = id * stride;
                    points[j + stride - 1] += 1.;
                    let m = 1. / points[j + stride - 1];
                    for k in 0..7 {
                        if k != 3 {
                            materials[8 * id + k] +=
                                (materials[8 * i + k] - materials[8 * id + k]) * m;
                        }
                    }
                    for k in 0..stride - 2 {
                        points[j + k] += (points[start + k] - points[j + k]) * m;
                    }
                    id
                };
                ids.push(id);
            }
            let mut used = 0;
            for i in (0..indices).step_by(3) {
                let a = ids[triangles[i] as usize];
                let b = ids[triangles[i + 1] as usize];
                let c = ids[triangles[i + 2] as usize];
                if a != b && a != c && b != c {
                    triangles[used..used + 3].copy_from_slice(&[a as f64, b as f64, c as f64]);
                    used += 3;
                }
            }
            for j in 0..keys.len() {
                points[(j + 1) * stride - 1] = 0.;
            }
            triangles[indices] = used as f64;
            keys.len()
        })
    })
}
