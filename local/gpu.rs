//! WebGL 2 draw lists. The browser owns graphics handles. Rust chooses the
//! passes and batches the identical meshes of each SKU into one instance draw.
//! Glass stays in visibility order. The first item defines the rack origin.
use super::{IO, RefCell};

#[derive(Default)]
struct Batch {
    first: usize,
    start: usize,
    count: usize,
}
#[derive(Default)]
struct Commands {
    groups: Vec<Batch>,
    ids: Vec<usize>,
    draws: Vec<(usize, usize)>,
    positions: Vec<f32>,
}
thread_local! {static GPU:RefCell<Commands>=RefCell::new(Commands::default());}

const FAST: u32 = 1;
const DEPTH: u32 = 2;
const CACHE_DEPTH: u32 = 4;
const EXTENDED: u32 = 8;
const CACHE_COLOR: u32 = 16;
#[unsafe(no_mangle)]
pub extern "C" fn passes(
    quality: u32,
    mobile: bool,
    width: f64,
    moving: bool,
    portrait: bool,
    daylight: bool,
    shadow: u32,
    current: u32,
) -> u32 {
    let desktop = !mobile && width >= 768.;
    let sun = daylight && shadow > 0;
    let size = if sun {
        if mobile {
            1024
        } else if desktop {
            shadow
        } else {
            2048
        }
    } else if mobile {
        1
    } else if quality != 2 || !desktop {
        current.min(2048)
    } else {
        current
    };
    IO.with_borrow_mut(|s| s[0] = size as f64);
    let mut mode = 0;
    if quality == 0 || quality == 1 && moving {
        mode |= FAST
    }
    if sun {
        mode |= DEPTH
    }
    if desktop && quality == 1 {
        mode |= CACHE_DEPTH
    }
    if mobile && (portrait || quality != 0) {
        mode |= EXTENDED
    }
    if quality == 0 && !moving && !sun {
        mode |= CACHE_COLOR
    }
    mode
}

// The four inputs per item can be overwritten by three outputs once the
// positions of all instances have been copied. No allocations after warmup.
#[unsafe(no_mangle)]
pub extern "C" fn packets(n: usize, keys: usize) -> usize {
    IO.with_borrow_mut(|s| {
        // The first 48 values remain available for project() during submission.
        let s = &mut s[48..];
        GPU.with_borrow_mut(|gpu| {
            let Commands {
                groups,
                ids,
                draws,
                positions,
            } = gpu;
            groups.clear();
            groups.resize_with(keys + 1, Batch::default);
            draws.clear();
            ids.clear();
            for i in 0..n {
                let key = s[i * 4] as usize;
                if key == 0 {
                    draws.push((i, 0));
                    continue;
                }
                let group = &mut groups[key];
                if group.count == 0 {
                    group.first = i;
                    ids.push(key)
                }
                group.count += 1;
            }
            let mut offset = 0;
            for &key in ids.iter() {
                let group = &mut groups[key];
                group.start = offset;
                offset += group.count * 3;
                draws.push((group.first, key));
                group.count = 0;
            }
            positions.resize(offset, 0.);
            for row in s[..n * 4].chunks_exact(4) {
                let key = row[0] as usize;
                if key == 0 {
                    continue;
                }
                let b = &mut groups[key];
                let pos = b.start + 3 * b.count;
                for axis in 0..3 {
                    positions[pos + axis] = (row[axis + 1] - s[4 * b.first + axis + 1]) as f32;
                }
                b.count += 1;
            }
            for (i, &(index, key)) in draws.iter().enumerate() {
                s[3 * i] = index as f64;
                s[3 * i + 1] = groups[key].start as f64;
                s[3 * i + 2] = groups[key].count as f64;
            }
            draws.len()
        })
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn translations() -> *const f32 {
    GPU.with_borrow(|g| g.positions.as_ptr())
}
#[unsafe(no_mangle)]
pub extern "C" fn translation_count() -> usize {
    GPU.with_borrow(|g| g.positions.len())
}

// Each candidate is either static (1), dynamic (2), or excluded (0).
// All static depth draws and non-ultra actors prefer the simplified mesh.
#[unsafe(no_mangle)]
pub extern "C" fn casters(n: usize, dynamic: bool, ultra: bool) -> usize {
    IO.with_borrow_mut(|s| {
        let mut count = 0;
        for i in 0..n {
            let flag = s[i] as u32;
            if flag & 3 != if dynamic { 2 } else { 1 } {
                continue;
            }
            let lod = flag & 4 != 0 && !(dynamic && ultra);
            s[count] = (2 * i + usize::from(lod)) as f64;
            count += 1;
        }
        count
    })
}

// Column-major matrices. Reuse the same 32 doubles across drawing passes.
#[unsafe(no_mangle)]
pub extern "C" fn project() {
    IO.with_borrow_mut(|s| {
        for col in 0..4 {
            let j = col * 4 + 16;
            for row in 0..4 {
                s[32 + 4 * col + row] = s[row] * s[j]
                    + s[row + 4] * s[j + 1]
                    + s[row + 8] * s[j + 2]
                    + s[row + 12] * s[j + 3];
            }
        }
    })
}
