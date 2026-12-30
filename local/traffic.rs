//! Crowd and trolley dynamics in metres. No path searches during a tick:
//! a detour result asks the host to fetch the next route after the call.
use super::{
    ENGINE, IO, Point, clamp,
    motion::{delta, ease, length, nonzero, unit},
    sq,
};
use std::f64::consts::{PI, TAU};
const QUEUED: u32 = 1;
const PLANTED: u32 = 2;
const PLAYER: u32 = 4;
const EXIT: u32 = 8;
const MOVING: u32 = 16;
const PASS: u32 = 32;
const BLOCKED: u32 = 64;
const QUEUE: u32 = 128;
// s[0..22] contains shopper state, followed by packed neighbours
// (x,z,vx,vz,queue index,customer id,flags). The last neighbour can be the player.
#[unsafe(no_mangle)]
pub extern "C" fn steer(dt: f64, flags: u32, n: usize, space: f64, clearance: f64) -> bool {
    IO.with_borrow_mut(|buf| {
        ENGINE.with_borrow(|eng| {
            let (s, rest) = buf.split_at_mut(22);
            let people = &rest[..n * 7];
            let f = &eng.floor;
            let old = Point::read(s, 0);
            let velocity = Point::read(s, 2);
            let guide = Point::read(s, 12);
            let goal = Point::read(s, 15);
            let lag = old.dist(guide);
            let distance = old.dist(goal);
            let gain = 8.6_f64.min(1.76 / nonzero(lag));
            let (mut vx, mut vz) = ((guide.x - old.x) * gain, (guide.z - old.z) * gain);
            let mut pace = 1_f64;
            let mut detour = false;
            let mut near = [(Point::default(), 0., 0.); 32];
            let mut count = 0;
            let planted = flags & PLANTED != 0;
            for o in people.chunks_exact(7) {
                let p = Point::read(o, 0);
                let kind = o[6] as u32;
                let player = kind & PLAYER != 0;
                let x = old.x - p.x;
                let z = old.z - p.z;
                if sq(x, z) > 2.85 * 2.85 {
                    continue;
                }
                let d = length(x, z).max(0.0001);
                let line = flags & kind & QUEUED != 0;
                let gap = if player {
                    space
                } else if line && x.abs() < 0.45 {
                    1.23
                } else {
                    clearance
                };
                if d < gap + 0.18 {
                    let r = d.min(gap);
                    near[count] = (p, r, if player { r } else { r.min(clearance) });
                    count += 1;
                }
                if planted || distance < 0.04 || lag < 0.006 || flags & PASS != 0 && player {
                    continue;
                }
                let (u, v) = (vx - o[2], vz - o[3]);
                let closing = -(x * u + z * v) / d;
                if closing <= 0. || vx * x + vz * z >= 0. {
                    continue;
                }
                let ahead = clamp(d * closing / nonzero(sq(u, v)), 0., 0.74);
                let miss = length(x + u * ahead, z + v * ahead);
                let risk = unit((gap + 0.25 - miss) / 0.61) * unit((2.85 - d) / 1.1);
                if risk == 0. {
                    continue;
                }
                let follows = line && s[17] > o[4] && x.abs() < 0.48 && z > 0.;
                let yields = if line {
                    s[17] > o[4]
                } else {
                    player || kind & (QUEUED | PLANTED) != 0 || s[18] > o[5]
                };
                if follows || yields && s[8] < 0.91 {
                    pace = pace.min(1. - risk * if follows { 0.96 } else { 0.58 });
                }
                if follows {
                    continue;
                }
                if s[19] == 0.
                    && flags & BLOCKED == 0
                    && risk > 0.28
                    && d < 2.14
                    && (player || length(o[2], o[3]) < 0.15)
                    && distance > d + 0.06
                {
                    detour = true;
                }
                let across = (x * v - z * u) / nonzero(length(u, v));
                let mut sign = if across > 0.18 { -1. } else { 1. };
                if !f.open(
                    Point {
                        x: old.x + sign * 0.44 * z / d,
                        z: old.z - sign * 0.44 * x / d,
                    },
                    0.,
                    0,
                ) {
                    sign = -sign;
                }
                let lateral = sign * risk * (lag * 7.1).min(1.28);
                vx += lateral * z / d;
                vz -= lateral * x / d;
            }
            s[8] = if pace < 0.9 {
                s[8] + dt
            } else {
                (s[8] - dt).max(0.)
            };
            s[9] += (pace.min(clamp(1. - (lag - 0.31) * 2., 0.12, 1.)) - s[9]) * ease(10., dt);
            let outside = flags & EXIT != 0;
            if outside {
                if flags & BLOCKED != 0 && distance < 2.04 {
                    if s[11] == 0. {
                        s[11] = if old.x < s[20] { -1. } else { 1. };
                    }
                    vx = clamp((s[20] + s[11] * 1.13 - old.x) * 3.6, -1.22, 1.22);
                    vz = 1.12;
                } else if flags & MOVING == 0 {
                    vz = vz.max(1.);
                }
            }
            let limit = if outside {
                1.84
            } else {
                (12.8 * lag).sqrt().min(1.84)
            };
            let norm = (limit / nonzero(length(vx, vz))).min(1.);
            let ax = vx * norm - velocity.x;
            let az = vz * norm - velocity.z;
            let blend = (dt * 8.4 / nonzero(length(ax, az))).min(1.);
            let mut pos = f.slide(
                old,
                (velocity.x + ax * blend) * dt,
                (velocity.z + az * blend) * dt,
                0.,
                0,
            );
            for &(p, r, _) in &near[..count] {
                let l = pos.dist(p);
                if l < r && l > 0. {
                    pos = f.slide(
                        pos,
                        (pos.x - p.x) * (r / l - 1.),
                        (pos.z - p.z) * (r / l - 1.),
                        0.,
                        0,
                    );
                }
            }
            if near[..count]
                .iter()
                .any(|&(p, _, r)| pos.dist(p) < r - 1e-7)
                || (pos.x - old.x) * velocity.x + (pos.z - old.z) * velocity.z < 0.
                    && sq(velocity.x, velocity.z) > 0.22 * 0.22
            {
                pos = old;
            }
            s[0] = pos.x;
            s[1] = pos.z;
            s[2] = (pos.x - old.x) / dt;
            s[3] = (pos.z - old.z) / dt;
            let speed = length(s[2], s[3]);
            let waiting = !planted && distance > 0.06;
            s[10] = if waiting && (speed < 0.17 || lag > 0.63) {
                if detour { dt } else { s[10] + dt }
            } else {
                0.
            };
            let tangent = if waiting && speed > 0.17 && flags & MOVING != 0 {
                clamp(delta(s[14], s[2].atan2(s[3])), -0.86, 0.86)
            } else {
                0.
            };
            let heading = if distance < 0.39 && flags & QUEUE != 0 {
                PI
            } else {
                s[14] + 0.72 * tangent
            };
            let turn = delta(s[4], heading);
            s[4] += clamp(turn * ease(13., dt), -4.8 * dt, 4.8 * dt);
            s[5] += (clamp(turn, -0.72, 0.72) - s[5]) * ease(10., dt);
            s[6] += (unit(speed / 1.42) - s[6]) * ease(12., dt);
            s[7] = (s[7] + TAU * speed * dt / (s[6].max(0.24) * (0.69 + 0.84 * s[6]))) % TAU;
            detour
        })
    })
}
const R: f64 = 1.16;
const LEN: f64 = 15.94;
const ARC: f64 = PI * R;
const LAP: f64 = 2. * (LEN + ARC);
fn lane(side: f64, d: f64) -> (Point, f64) {
    let d = (d % LAP + LAP) % LAP;
    let (x, z, angle) = if d < LEN {
        (-R, d, 0.)
    } else if d < LEN + ARC {
        let a = (d - LEN) / R;
        (-R * a.cos(), LEN + R * a.sin(), a)
    } else if d < 2. * LEN + ARC {
        (R, 2. * LEN + ARC - d, PI)
    } else {
        let a = PI + (d - 2. * LEN - ARC) / R;
        (-R * a.cos(), R * a.sin(), a)
    };
    (
        Point {
            x: side * (11.83 + x),
            z: z - 4.96,
        },
        side * angle,
    )
}
#[unsafe(no_mangle)]
pub extern "C" fn track(side: f64, d: f64) {
    IO.with_borrow_mut(|s| {
        let (p, a) = lane(side, d);
        s[0] = p.x;
        s[1] = p.z;
        s[2] = a;
    })
}
// 0 = advance, 1 = request bypass, 2 = emergency brake, 3 = reached waypoint.
#[unsafe(no_mangle)]
pub extern "C" fn cart(dt: f64, side: f64, n: usize, path: bool) -> u32 {
    IO.with_borrow_mut(|buf| {
        ENGINE.with_borrow(|e| {
            let (s, p) = buf.split_at_mut(10);
            let people = &p[..3 * n];
            let (sin, cos) = s[2].sin_cos();
            if !path
                && s[6] == 0.
                && s[3] > 0.
                && people.chunks_exact(3).any(|q| {
                    let r = 1.5 + q[2];
                    [0.62, 1.6, 2.6]
                        .into_iter()
                        .any(|d| sq(q[0] - s[0] - d * sin, q[1] - s[1] - d * cos) < r * r)
                })
            {
                return 1;
            }
            let travel = (s[3] + dt * 1.22).min(if side == 1. { 0.889 } else { 0.786 }) * dt;
            let axle = Point {
                x: s[0] + 0.62 * sin,
                z: s[1] + 0.62 * cos,
            };
            let (next, desired, reached) = if path {
                let q = Point::read(s, 7);
                let d = axle.dist(q);
                let t = (travel / nonzero(d)).min(1.);
                (
                    Point {
                        x: axle.x + (q.x - axle.x) * t,
                        z: axle.z + (q.z - axle.z) * t,
                    },
                    (q.x - axle.x).atan2(q.z - axle.z),
                    d <= travel + 0.0001,
                )
            } else {
                let (p, a) = lane(side, s[4] + travel);
                (
                    Point {
                        x: p.x + 0.62 * a.sin(),
                        z: p.z + 0.62 * a.cos(),
                    },
                    a,
                    false,
                )
            };
            if !e.floor.open(next, 0.62, 0)
                || people.chunks_exact(3).any(|q| {
                    let other = Point::read(q, 0);
                    other.dist(next) < (1.34 + q[2]).min(other.dist(axle)) - 1e-6
                })
            {
                return 2;
            }
            let angle = s[2] + clamp(delta(s[2], desired), -dt * 2.25, dt * 2.25);
            s[0] = next.x - 0.62 * angle.sin();
            s[1] = next.z - 0.62 * angle.cos();
            s[2] = angle;
            s[3] = travel / dt;
            if !path {
                s[4] = (s[4] + travel) % LAP;
            }
            let anim = unit(s[3] / 1.42);
            s[5] = (s[5] + TAU * travel / (anim.max(0.14) * (0.69 + 0.84 * anim))) % TAU;
            s[9] = anim;
            if reached { 3 } else { 0 }
        })
    })
}
