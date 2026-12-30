//! Pointer, keyboard and touch queries. The same stand geometry is used for
//! ray picking and for the action prompt shown when the player walks closer.
use super::{
    IO, clamp,
    motion::{ease, length, unit},
    sq,
};

fn interval(lo: &mut f64, hi: &mut f64, x: f64, d: f64, min: f64, max: f64) {
    let v = if d == 0. { 1e-9 } else { d };
    let a = (min - x) / v;
    let b = (max - x) / v;
    *lo = lo.max(a.min(b));
    *hi = hi.min(a.max(b));
}

// 0 floor, 1 TV, 2 carts, 3 entrance, 4 exit, 5 dock, 6+ stand index.
// Input rows are x,z,cos,sin,width,chilled. A hidden stand has zero width.
#[unsafe(no_mangle)]
pub extern "C" fn pick(
    n: usize,
    near: bool,
    staff: bool,
    overview: bool,
    player_z: f64,
    front: f64,
    back: f64,
    tv: f64,
) -> usize {
    IO.with_borrow(|s| {
        let (x, y, z, dx, dy, dz) = (s[0], s[1], s[2], s[3], s[4], s[5]);
        let mut best = if near { 1.72 } else { tv };
        let mut hit = usize::from(!near && tv.is_finite());
        if !near && !staff && (z > front || overview) {
            let (mut lo, mut hi) = (0., best);
            interval(&mut lo, &mut hi, x, dx, 6.62, 9.2);
            interval(&mut lo, &mut hi, z, dz, 17., 19.7);
            interval(&mut lo, &mut hi, y, dy, 0., 1.6);
            if lo < hi {
                hit = 2;
                best = lo
            }
        }
        if !near && !overview && dz.abs() > 0.0001 {
            for (wall, half) in [(front, 2.16), (-12.34, 1.65), (back, 1.81)] {
                let t = (wall - z) / dz;
                let h = y + dy * t;
                if t <= 0. || t >= best || (x + dx * t).abs() >= half || h <= 0. || h >= 3.37 {
                    continue;
                }
                if wall == front && (player_z - front).abs() < 6.3 {
                    hit = if player_z > front { 3 } else { 4 };
                    best = t
                }
                if wall < 0. && player_z < -6.6 && staff {
                    hit = 5;
                    best = t
                }
            }
        }
        for (i, row) in s[6..6 + 6 * n].chunks_exact(6).enumerate() {
            let (rx, rz, c, a, half, chilled) = (
                x - row[0],
                z - row[1],
                row[2],
                row[3],
                row[4] * 0.5,
                row[5] != 0.,
            );
            if half <= 0. {
                continue;
            }
            let (u, d) = (rx * c - rz * a, rx * a + rz * c);
            let distance = if near {
                if d < 0.51 || u.abs() > half + 1.07 {
                    continue;
                }
                length(
                    (u.abs() - half).max(0.),
                    d - if chilled { 0.58 } else { 0.99 },
                )
            } else {
                let (mut lo, mut hi) = (0., 1e4);
                let (h, depth) = if chilled { (2.5, 0.63) } else { (3.42, 1.285) };
                interval(
                    &mut lo,
                    &mut hi,
                    u,
                    dx * c - dz * a,
                    -half - 0.145,
                    half + 0.145,
                );
                interval(&mut lo, &mut hi, d, dx * a + dz * c, -depth, depth);
                interval(&mut lo, &mut hi, y, dy, 0., h);
                if lo > hi {
                    continue;
                }
                lo
            };
            if distance < best {
                hit = 6 + i;
                best = distance
            }
        }
        hit
    })
}

// Ease the chase camera across both doorways and the staff bay. No world
// coordinates are changed, so switching camera mode cannot move the actor.
#[unsafe(no_mangle)]
pub extern "C" fn chase(
    dt: f64,
    first: bool,
    staff: bool,
    carrying: bool,
    pay: bool,
    reduced: bool,
) -> bool {
    IO.with_borrow_mut(|s| {
        let (x, z, front, back, rx, rz) = (s[5], s[6], s[7], s[8], s[9], s[10]);
        let bay = if !first && staff && z < back + 0.6 {
            unit((-z - 7.7) / 3.85)
        } else {
            0.
        };
        let facade = if first {
            0.
        } else {
            unit((z - front + 0.45) / 3.62)
        };
        let k = ease(8., dt);
        s[0] += (bay - s[0]) * k;
        s[1] += (facade - s[1]) * k;
        let counter = (z - rz).abs() < 0.68 && x.abs() < 2.57;
        let into = if staff && !first && !carrying && (pay || counter) {
            unit(1. - length(x - rx, z - rz) / 3.35)
        } else {
            0.
        };
        s[2] += (into - s[2]) * if reduced { 1. } else { ease(6.5, dt) };
        let k = if first || reduced { 1. } else { ease(18., dt) };
        s[3] += (x - s[3]) * k;
        s[4] += (z - s[4]) * k;
        (into - s[2]).abs() > 0.001
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn trail(n: usize, capacity: usize, x: f64, z: f64, tx: f64, tz: f64) -> usize {
    IO.with_borrow_mut(|s| {
        let (src, dst) = s.split_at_mut(n * 2);
        let (mut px, mut pz, mut offset, mut count) = (x, z, 0.52, 0usize);
        for q in src.chunks_exact(2) {
            let (dx, dz) = (q[0] - px, q[1] - pz);
            let d = length(dx, dz);
            while offset < d && count < capacity {
                let ux = px + dx * (offset / d);
                let uz = pz + dz * (offset / d);
                dst[3 * count] = ux;
                dst[3 * count + 1] = uz;
                dst[3 * count + 2] = f64::from(sq(ux - tx, uz - tz) > 0.35 * 0.35);
                count += 1;
                offset += 0.39;
            }
            if count == capacity {
                break;
            }
            offset -= d;
            px = q[0];
            pz = q[1];
        }
        count
    })
}

// Return a draw mask. A zero skips drawing without skipping the simulation.
#[unsafe(no_mangle)]
pub extern "C" fn draw_frame(
    dt: f64,
    working: bool,
    active: bool,
    before_deadline: bool,
    hires: bool,
    dirty: bool,
    light_mobile: bool,
) -> u32 {
    IO.with_borrow_mut(|s| {
        let goal = f64::from(working);
        s[0] += (goal - s[0]) * ease(9.5, dt);
        if (s[0] - goal).abs() < 0.002 {
            s[0] = goal
        }
        let high = !active && s[0] == goal;
        if before_deadline && high == hires && (!dirty || light_mobile) {
            0
        } else if high {
            2
        } else {
            1
        }
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn hint_xy(w: f64, h: f64, half: f64, u: f64, v: f64, first: bool) {
    IO.with_borrow_mut(|s| {
        let mut x = (1. + u) * 0.5 * w;
        let mut y = (1. - v) * 0.5 * h;
        if !first && (x - w * 0.5).abs() < half + h * 0.126 {
            if w > 640. {
                x = w * 0.5 + (if x < w * 0.5 { -1. } else { 1. }) * (half + h * 0.115)
            } else {
                x = w * 0.5;
                y = h * 0.31
            }
        }
        s[0] = clamp(x, half + 12., w - half - 12.);
        s[1] = clamp(y, if w < 720. { 125. } else { 82. }, h - 85.);
    })
}

// A command can also close the existing view, stop tracking a guest, or hide
// the media panel. These transitions must happen before applying the command.
const LEAVE: u32 = 256;
const UNWATCH: u32 = 512;
const HIDE_MEDIA: u32 = 1024;
const TV: u32 = 1;
const VIEWS: u32 = 2;
const NIGHT: u32 = 3;
const ZOOM: u32 = 4;
const REVERSE: u32 = 5;
const PLAYER: u32 = 6;
const WATCH: u32 = 7;
const NEXT: u32 = 8;
const RETURN: u32 = 9;
const USE: u32 = 10;
const OVERVIEW: u32 = 11;
const EXPAND: u32 = 12;
const ABORT: u32 = 13;
const RESUME: u32 = 14;
const CART: u32 = 15;
const STREET: u32 = 16;
const DOCK: u32 = 17;
const CAMERA: u32 = 18;
const HELP: u32 = 19;
const QUALITY: u32 = 20;
const STATION: u32 = 25;
const CART_STOP: u32 = 26;
const ENTER: u32 = 27;
const EXIT: u32 = 28;
const LEAVE_TILL: u32 = 29;
const STOP: u32 = 30;
const ADVANCE: u32 = 24;
const EXIT_OVERVIEW: u32 = 31;

#[unsafe(no_mangle)]
pub extern "C" fn command(action: u32, state: u32) -> u32 {
    let (view, tv, portrait, watch, delivery, ready, staff, overview) = (
        state & 1 != 0,
        state & 2 != 0,
        state & 4 != 0,
        state & 8 != 0,
        state & 16 != 0,
        state & 32 != 0,
        state & 64 != 0,
        state & 128 != 0,
    );
    let (to_cart, outside, serving, to_till) = (
        state & 256 != 0,
        state & 512 != 0,
        state & 1024 != 0,
        state & 2048 != 0,
    );
    match action {
        TV => return HIDE_MEDIA | if tv { LEAVE } else { TV },
        VIEWS => return HIDE_MEDIA | VIEWS,
        NIGHT => return NIGHT,
        ZOOM | REVERSE if portrait => return action,
        _ => {}
    }
    let persistent = matches!(action, QUALITY | EXPAND | HELP);
    let mut flags = if view && !persistent { LEAVE } else { 0 };
    if action == PLAYER {
        return flags;
    }
    if matches!(action, WATCH | NEXT) {
        return flags
            | if delivery || !ready {
                0
            } else if watch && action == WATCH {
                UNWATCH
            } else {
                NEXT
            };
    }
    if watch && !persistent {
        flags |= UNWATCH;
        if matches!(action, RETURN | USE) {
            return flags;
        }
    }
    if matches!(action, OVERVIEW | EXPAND) {
        return flags | action;
    }
    if delivery {
        return flags
            | match action {
                ABORT => ABORT,
                RESUME | USE => RESUME,
                _ => 0,
            };
    }
    flags
        | match action {
            CART if staff => 0,
            CART if to_cart => CART_STOP,
            STREET if outside => ENTER,
            STREET => EXIT,
            DOCK | STATION if !staff => 0,
            CAMERA if overview => EXIT_OVERVIEW,
            STATION if serving => LEAVE_TILL,
            STATION if to_till => STOP,
            USE if serving => ADVANCE,
            ZOOM | REVERSE | RETURN | ABORT | RESUME => 0,
            _ => action,
        }
}

// Pick the next visible customer in roster order. On the first request prefer
// a customer actively looking at a shelf, then one approaching or paying.
#[unsafe(no_mangle)]
pub extern "C" fn subject(n: usize, after: i32) -> i32 {
    IO.with_borrow(|s| {
        let mut chosen = -1;
        let mut rank = 8;
        for (i, row) in s[..2 * n].chunks_exact(2).enumerate() {
            let id = row[0] as i32;
            if id < 0 {
                continue;
            }
            if after >= 0 {
                if id > after {
                    return i as i32;
                }
                if chosen < 0 {
                    chosen = i as i32
                }
            } else {
                let priority = match row[1] as u32 {
                    5 => 0,
                    4 => 1,
                    7 => 2,
                    3 => 3,
                    6 => 4,
                    2 => 5,
                    _ => 6,
                };
                if priority < rank {
                    rank = priority;
                    chosen = i as i32;
                }
            }
        }
        chosen
    })
}
