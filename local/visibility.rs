//! Shared software / GPU visibility pass. Six world-space frustum planes,
//! camera coordinates and then one bounding volume per potentially visible draw.
//! Sorting by the original ordinal in ties keeps glass blending deterministic.
use super::{IO, RefCell};
#[derive(Default)]
struct Draw {
    key: f64,
    id: usize,
    lod: bool,
}
thread_local! {static VISIBLE:RefCell<Vec<Draw>>=const{RefCell::new(Vec::new())};}
const CHARACTER: u32 = 1;
const TEXTURE: u32 = 2;
const SIMPLE: u32 = 4;
const GLASS: u32 = 8;
const FLOOR: u32 = 16;
const SKY: u32 = 32;
#[unsafe(no_mangle)]
pub extern "C" fn visible(n: usize, limit: f64, fast: bool, balanced: bool, cpu: bool) -> usize {
    IO.with_borrow_mut(|v| {
        VISIBLE.with_borrow_mut(|draws| {
            draws.clear();
            let planes = &v[..24];
            let (cx, cy, cz) = (v[24], v[25], v[26]);
            for row in v[27..27 + 6 * n].chunks_exact(6) {
                let (x, y, z, r) = (row[0], row[1], row[2], row[3]);
                if planes
                    .chunks_exact(4)
                    .any(|p| p[0] * x + p[1] * y + p[2] * z + p[3] < -r)
                {
                    continue;
                }
                let f = row[4] as u32;
                let actor = f & CHARACTER != 0;
                let d = (x - cx) * (x - cx) + (y - cy) * (y - cy) + (z - cz) * (z - cz);
                let threshold = if actor {
                    13.7
                } else if f & TEXTURE != 0 {
                    25.
                } else {
                    19.
                };
                let lod = f & SIMPLE != 0
                    && d > limit
                    && (fast && d > threshold || balanced && d > if actor { 38. } else { 68. });
                let key = if cpu {
                    if f & GLASS != 0 {
                        4.
                    } else if f & FLOOR != 0 {
                        3.
                    } else if r > 6. {
                        2.
                    } else if actor {
                        0.
                    } else {
                        1.
                    }
                } else if f & SKY != 0 {
                    2e4
                } else if f & GLASS != 0 {
                    1e6 - d
                } else if f & FLOOR != 0 {
                    1e4
                } else {
                    d
                };
                draws.push(Draw {
                    key,
                    id: row[5] as usize,
                    lod,
                });
            }
            draws.sort_unstable_by(|a, b| a.key.total_cmp(&b.key).then(a.id.cmp(&b.id)));
            for (i, d) in draws.iter().enumerate() {
                v[2 * i] = (2 * d.id + usize::from(d.lod)) as f64;
                v[2 * i + 1] = d.key;
            }
            draws.len()
        })
    })
}
