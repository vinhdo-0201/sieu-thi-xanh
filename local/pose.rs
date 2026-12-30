//! Two-bone inverse kinematics, gait and foot contacts in metres.
use super::{
    IO, clamp,
    motion::{delta, length, unit},
};
use std::f64::consts::{PI, TAU};
fn smooth(x: f64) -> f64 {
    let k = unit(x);
    k * k * (3. - 2. * k)
}
#[unsafe(no_mangle)]
pub extern "C" fn ground(x: f64, z: f64) -> f64 {
    if x.abs() < 1.815 && (z - 16.109).abs() < 1.1675 {
        return 0.012;
    }
    if z > 20.28 && x.abs() < 6.5 {
        return 0.022;
    }
    for (cz, w, d) in [(4.55, 3.68, 2.36), (-2.97, 4.45, 1.62), (8.09, 3.17, 3.85)] {
        let edge = (w / 2. - x.abs()).min(d / 2. - (cz - z).abs());
        if edge > 0. {
            return 0.012 * smooth(edge / 0.026);
        }
    }
    0.
}
#[unsafe(no_mangle)]
pub extern "C" fn spring(x: f64, v: f64, goal: f64, f: f64, dt: f64) -> f64 {
    let d = x - goal;
    let b = (v + f * d) * dt;
    let e = (-f * dt).exp();
    IO.with_borrow_mut(|s| s[0] = (v - f * b) * e);
    goal + (d + b) * e
}
fn norm(v: [f64; 3]) -> f64 {
    v[0].hypot(v[1]).hypot(v[2])
}
fn unit3(v: [f64; 3]) -> [f64; 3] {
    let n = norm(v);
    if n == 0. {
        return [0.; 3];
    }
    v.map(|a| a / n)
}
#[unsafe(no_mangle)]
pub extern "C" fn arm(l: f64, r: f64, low: f64, high: f64) {
    IO.with_borrow_mut(|s| {
        let end = [s[0], s[1], s[2]];
        let mut pole = [s[3], s[4], s[5]];
        let d = clamp(norm(end), low, high);
        let dir = unit3(end);
        let dot = dir[0] * pole[0] + dir[1] * pole[1] + dir[2] * pole[2];
        for i in 0..3 {
            pole[i] -= dot * dir[i];
        }
        let perp = unit3(pole);
        let along = (d * d + l * l - r * r) / (2. * d);
        let height = (l * l - along * along).max(0.).sqrt();
        for i in 0..3 {
            s[i] = dir[i] * along + perp[i] * height;
            s[i + 3] = dir[i] * d - s[i];
        }
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn leg(x: f64, y: f64, z: f64) {
    let down = length(-y, x);
    let (l, r) = (0.406, 0.396);
    let bend = clamp(
        (down * down + z * z - l * l - r * r) / (2. * l * r),
        -1.,
        0.99998,
    )
    .acos();
    IO.with_borrow_mut(|s| {
        s[0] = -z.atan2(down) - (r * bend.sin()).atan2(l + r * bend.cos());
        s[1] = x.atan2(-y);
        s[2] = bend;
    })
}
// Slots 0..5 hold the body and previous stance. Slots 6..16 are the
// footprint/replant/release history. Slots 17..26 are consumed by the rig.
#[unsafe(no_mangle)]
pub extern "C" fn foot(phase: f64, amount: f64, run: f64, side: f64, live: bool, dt: f64) {
    IO.with_borrow_mut(|s| {
        let u = (phase / TAU + if side == 1. { 0. } else { 0.5 }) % 1.;
        let stride = 0.69 + 0.84 * amount + 1.01 * run;
        let support_time = (0.756 / stride).min(0.555);
        let planted = u < support_time;
        let rest = amount < 0.055;
        let t = if planted {
            u / support_time
        } else {
            (u - support_time) / (1. - support_time)
        };
        let push = smooth((t - 0.69) / 0.31);
        let heel = smooth(t * 5.);
        let lift = if planted { 0. } else { (t * PI).sin() };
        let roll = amount
            * if planted {
                (0.35 + 0.18 * run) * push - 0.14 * (1. - heel)
            } else {
                (0.35 + 0.18 * run) - (0.49 + 0.18 * run) * smooth(t)
                    + (0.25 + 0.34 * run) * (t * TAU).sin() * lift
            };
        let support = if roll > 0. { 0.198 } else { -0.067 };
        let bend = if live { roll.max(0.) * 0.36 } else { 0. };
        let sweep = if planted {
            1. - 2. * t
        } else {
            -1. + 2. * smooth(t) - 0.22 * (t * TAU).sin()
        };
        let mut z = side * 0.038 * (1. - amount) + amount * stride * support_time * 0.5 * sweep;
        let mut x = side * (0.123 - 0.041 * amount + 0.016 * lift);
        let mut yaw = side * (0.113 - 0.07 * amount);
        let mut extra = 0.;
        let (px, pz, angle, size) = (s[0], s[1], s[2], s[3]);
        let (si, co) = angle.sin_cos();
        if live {
            let wx = px + size * (x * co + z * si);
            let wz = pz + size * (z * co - x * si);
            let heading = angle + yaw;
            let mut anchor = [s[6], s[7], s[8]];
            let stance = planted || rest;
            if !anchor[0].is_finite() || length(anchor[0] - wx, anchor[1] - wz) > 1.1 {
                anchor = [wx, wz, heading];
                s[13] = 0.;
            }
            if stance {
                if s[4] == 0. && s[13] == 0. {
                    anchor = [wx, wz, heading];
                }
                let error = length(anchor[0] - wx, anchor[1] - wz);
                let twist = delta(anchor[2], heading).abs();
                let (limit, turn) = if rest { (0.068, 0.31) } else { (0.32, 0.87) };
                if s[13] == 0. && (s[5] == 0. || !rest) && (error > limit || twist > turn) {
                    s[9..12].copy_from_slice(&anchor);
                    s[12] = 0.;
                    s[13] = if rest { 0.245 } else { 0.126 };
                }
                if s[13] > 0. {
                    s[12] += dt;
                    let f = unit(s[12] / s[13]);
                    let k = smooth(f);
                    extra = (f * PI).sin() * if rest { 0.041 } else { 0.064 };
                    anchor = [
                        s[9] + (wx - s[9]) * k,
                        s[10] + (wz - s[10]) * k,
                        s[11] + delta(s[11], heading) * k,
                    ];
                    if f >= 1. {
                        s[13] = 0.;
                    }
                }
            } else {
                s[13] = 0.;
                if s[4] != 0. {
                    s[14] = anchor[0] - wx;
                    s[15] = anchor[1] - wz;
                    s[16] = delta(heading, anchor[2]);
                }
                let f = (1. - smooth(t * 2.35)) * amount;
                anchor = [wx + s[14] * f, wz + s[15] * f, heading + s[16] * f];
            }
            s[4] = if stance { 1. } else { 0. };
            s[6..9].copy_from_slice(&anchor);
            let dx = (anchor[0] - px) / size;
            let dz = (anchor[1] - pz) / size;
            x = dx * co - dz * si;
            z = dz * co + dx * si;
            yaw = delta(angle, anchor[2]);
        }
        let foot = angle + yaw;
        let (sin, cos) = foot.sin_cos();
        let wx = px + size * (x * co + z * si);
        let wz = pz + size * (z * co - x * si);
        let mut floor = 0_f64;
        if live {
            for d in [-0.058, 0.065, 0.183] {
                floor = floor.max(ground(wx + d * sin, wz + d * cos));
            }
        }
        let height = extra + lift * lift * (0.078 + 0.085 * run) * amount;
        let sole = if live { 0.083 } else { 0.085 };
        let y = sole * roll.cos()
            + support * roll.sin()
            + height
            + floor / size
            + 0.071 * ((roll - bend).sin() - roll.sin());
        let offset = support * (1. - roll.cos())
            + 0.083 * roll.sin()
            + 0.071 * (roll.cos() - (roll - bend).cos());
        s[17..27].copy_from_slice(&[
            x + offset * yaw.sin(),
            y,
            z + offset * yaw.cos(),
            yaw,
            roll,
            height,
            bend,
            wx + 0.066 * sin,
            floor + 0.002,
            wz + 0.066 * cos,
        ]);
    })
}

// Face springs are stored alongside the skeleton. This lets the host change
// renderers or restore a GL context without losing a blink or a head turn.
fn drive(s: &mut [f64], k: usize, goal: f64, f: f64, dt: f64) -> f64 {
    let i = 32 + 2 * k;
    if s[i].is_nan() {
        s[i] = goal;
        s[i + 1] = 0.;
        return goal;
    }
    let d = s[i] - goal;
    let b = (s[i + 1] + f * d) * dt;
    let e = (-f * dt).exp();
    s[i] = goal + (d + b) * e;
    s[i + 1] = (s[i + 1] - f * b) * e;
    s[i]
}

#[unsafe(no_mangle)]
pub extern "C" fn gaze(
    t: f64,
    dt: f64,
    amount: f64,
    lean: f64,
    player: bool,
    employee: bool,
    walking: bool,
    browsing: bool,
    inspect: bool,
) {
    IO.with_borrow_mut(|s| {
        let npc = !player && !employee;
        let b = t - s[0];
        let u = t - s[1];
        let shut = smooth(b / 0.063) * smooth((0.193 - b) / 0.13);
        let browse = if walking {
            drive(s, 0, if browsing { 0.84 } else { 0. }, 7., dt)
        } else if npc {
            smooth(u / 0.82) * smooth((3.2 - u) / 1.13)
        } else {
            0.
        };
        let (side, ex, ey) = (s[2], s[13], s[14]);
        let weight = drive(s, 1, side, 4., dt);
        let reach = drive(s, 2, f64::from(player && inspect), 11., dt);
        let turn = clamp(s[3], -0.85, 0.85);
        let (dx, dz, rotation) = (s[4] - s[6], s[5] - s[7], s[8]);
        let distance = length(dx, dz);
        let facing = delta(rotation, dx.atan2(dz));
        let attend = facing.abs() < if npc { 0.79 } else { 1.41 }
            && distance < if employee { 4. } else { 3.5 };
        if employee && attend && distance < 3.2 && s[9] == 0. {
            s[9] = 1.;
            s[10] = t
        }
        if distance > 3.8 || !distance.is_finite() {
            s[9] = 0.
        }
        let nod = t - s[10];
        let greeting = 0.132 * smooth(nod / 0.29) * smooth((0.81 - nod) / 0.46);
        let (focus, fix) = (s[11], s[12]);
        let look = if attend {
            clamp(facing, -0.65, 0.65)
        } else {
            focus * if npc { 0.9 } else { 0.38 }
        };
        let yaw = drive(
            s,
            3,
            look + (0. - look) * amount + turn * 0.63 + 0.18 * lean,
            24.,
            dt,
        );
        let pitch = if npc {
            (if walking {
                0.045 + 0.15 * browse
            } else {
                0.215
            }) + 0.1 * fix
                + 0.119 * browse
        } else {
            0.014 + 0.055 * fix + reach * 0.21
        };
        let down = drive(s, 4, pitch, 7., dt);
        let swivel = drive(
            s,
            5,
            if npc {
                focus * 0.43 + 0.064 * weight
            } else {
                0.
            },
            3.7,
            dt,
        );
        let eye_x = drive(
            s,
            6,
            clamp(pitch - down + 0.047 * fix + ey, -0.14, 0.14),
            53.,
            dt,
        );
        let eye_y = drive(
            s,
            7,
            clamp(
                (look * (1. - amount) + turn * 0.93 - yaw) * 0.64 + 0.16 * look + ex,
                -0.29,
                0.29,
            ),
            53.,
            dt,
        );
        s[..9].copy_from_slice(&[
            shut,
            browse,
            weight,
            reach,
            turn,
            yaw,
            down + greeting,
            eye_x,
            eye_y,
        ]);
        s[11] = swivel;
    })
}
