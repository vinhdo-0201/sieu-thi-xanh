//! Practice only. Object identity, DOM, session storage and the external shop
//! stay with the host. All inventory rows are checked before any write.
use super::{
    IO, clamp,
    motion::{delta, unit},
};
const START: f64 = 0.64;
const PERIOD: f64 = 2.48;
const SCAN: f64 = 1.845;
fn paid_time(count: usize) -> f64 {
    START + PERIOD * count as f64
}
fn progress(clock: f64, count: usize) -> (usize, f64) {
    let index = (((clock - START) / PERIOD).floor() as usize).min(count.saturating_sub(1));
    (index, clock - START - index as f64 * PERIOD)
}
#[unsafe(no_mangle)]
pub extern "C" fn register(clock: f64, count: usize) {
    IO.with_borrow_mut(|s| {
        let (i, t) = progress(clock, count);
        s[0] = clock - paid_time(count);
        s[1] = i as f64;
        s[2] = t;
        s[3] = if (t - SCAN).abs() < 0.14 { 1. } else { 0. };
    });
}
#[unsafe(no_mangle)]
pub extern "C" fn cashier(
    clock: f64,
    dt: f64,
    count: usize,
    n: usize,
    manual: bool,
    prompt: i32,
) -> f64 {
    let finish = paid_time(count);
    if prompt >= 0 {
        let stop = if (prompt as usize) < count {
            paid_time(prompt as usize) + SCAN
        } else {
            finish
        };
        return dt.min((stop - 0.015 - clock).max(0.));
    }
    if !manual && n >= 3 && clock < finish {
        dt + (dt * if n >= 5 { 1.5 } else { 1. }).min(finish - clock)
    } else {
        dt
    }
}
// Identifiers are mirrored in crowd3.js. A successful step emits either one
// host action, or a mask of markers crossed during one shelf interaction.
const STROLL: u32 = 1;
const ENTER: u32 = 2;
const SHOP: u32 = 3;
const ALIGN: u32 = 4;
const BROWSE: u32 = 5;
const QUEUE: u32 = 6;
const PAY: u32 = 7;
const DEPART: u32 = 8;
const EXIT: u32 = 9;
const WAIT: u32 = 10;
#[unsafe(no_mangle)]
pub extern "C" fn visit(stage: u32, dt: f64, walking: bool) -> u32 {
    IO.with_borrow_mut(|s| {
        if walking {
            s[0] = dt
                * s[0]
                * (if stage == EXIT || stage == 11 {
                    1.065
                } else {
                    1.
                })
                * (if stage == STROLL { 0.57 } else { 1. });
            return 1;
        }
        let (x, z, dist, clock, pause) = (s[1], s[2], s[3], s[4], s[5]);
        let aligned = delta(s[6], s[7]).abs() <= 0.08;
        match stage {
            STROLL => 2,
            ENTER if z <= s[8] - 0.48 => 3,
            SHOP if dist <= 0.35 => 4,
            ALIGN if aligned && dist <= 0.035 => 5,
            BROWSE => {
                let t = clock - pause;
                let k = unit((t - 0.94) / 0.596);
                s[0] = k * k * (3. - 2. * k);
                // Preserve order when a slow frame straddles several markers.
                16 + u32::from(t >= 0.63)
                    + 2 * u32::from(t > 0.94)
                    + 4 * u32::from(t >= 2.57)
                    + 8 * u32::from(t >= 3.06)
            }
            QUEUE if aligned && s[9] == 0. && s[10] < s[11] + 1.6 && dist < 0.04 => {
                s[0] = paid_time(s[12] as usize) + 2.39;
                6
            }
            PAY => {
                let count = s[12] as usize;
                let (i, t) = progress(clock, count);
                let scanned = s[13] as usize + usize::from(t >= SCAN && s[13] == i as f64);
                s[0] = scanned as f64;
                if clock >= pause && scanned == count {
                    8
                } else {
                    7
                }
            }
            DEPART if x.abs() >= 1.08 => 9,
            EXIT if z >= s[14] - 1.1 && x.abs() <= 1.65 => 10,
            WAIT if clock >= pause => 11,
            _ => 0,
        }
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn clip_state(
    stage: u32,
    cashier: bool,
    walking: bool,
    clock: f64,
    pause: f64,
    n: usize,
    amount: f64,
) -> u32 {
    let paid = clock - paid_time(n);
    if cashier {
        return u32::from(stage == PAY && paid < 0.);
    }
    match stage {
        BROWSE if clock >= pause => 2,
        PAY if paid >= 1.72 => 3,
        PAY if paid >= 0. => 4,
        PAY => 5,
        DEPART | EXIT | 11 if n != 0 => 3,
        _ if amount > if walking { 0.045 } else { 0.135 } => 6,
        _ => 7,
    }
}
fn smooth(t: f64) -> f64 {
    let t = unit(t);
    t * t * (3. - 2. * t)
}
#[unsafe(no_mangle)]
pub extern "C" fn delivery(age: f64, lift: bool) -> bool {
    IO.with_borrow_mut(|s| {
        if lift {
            s[0] = smooth(age / 0.49);
            s[1] = 1. - smooth((age - 0.61) / 0.63);
            s[2] = 1. - smooth((age - 0.48) / 0.67);
            age >= 1.29
        } else {
            s[0] = 1. - smooth((age - 0.75) / 0.44);
            s[1] = smooth(age / 0.49);
            s[2] = smooth((age - 0.19) / 0.48);
            age > 1.21
        }
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn change_quantity(qty: f64, available: f64, change: f64, buyer: bool) -> f64 {
    let next = qty + change;
    if buyer && next.is_finite() && next >= 0. && next <= available && next.trunc() == next {
        next
    } else {
        -1.
    }
}
#[unsafe(no_mangle)]
pub extern "C" fn order_state(seller: bool, from: i32, to: i32) -> bool {
    seller && matches!((from, to), (0, 1) | (0, 3) | (1, 2) | (1, 3))
}
// Interleaved (stock, quantity, price, picked). 0 checkout, 1 receive,
// 2 cancel, 3 pick a unit, 4 put back, 5 pay at the practice counter.
#[unsafe(no_mangle)]
pub extern "C" fn transact(action: u32, count: usize) -> f64 {
    IO.with_borrow_mut(|s| {
        let rows = &mut s[..4 * count];
        let mut amount = 0.;
        for row in rows.chunks_exact_mut(4) {
            let (stock, qty, price, picked) = (row[0], row[1], row[2], row[3]);
            if !stock.is_finite() || !qty.is_finite() || qty < 0. || qty.trunc() != qty {
                return -1.;
            }
            match action {
                0 if qty <= stock && qty > 0. => {
                    row[0] -= qty;
                    row[1] = 0.;
                    amount += price * qty;
                }
                1 if qty > 0. && stock + qty + picked <= 9999. => row[0] += qty,
                2 => row[0] = clamp(stock + qty, 0., 9999.),
                3 if stock > qty => {
                    row[0] -= 1.;
                    row[3] += 1.;
                }
                4 if picked >= 1. => {
                    row[0] += 1.;
                    row[3] -= 1.;
                }
                5 if picked >= 1. => {
                    row[3] -= 1.;
                    amount += price;
                }
                _ => return -1.,
            }
        }
        amount
    })
}
